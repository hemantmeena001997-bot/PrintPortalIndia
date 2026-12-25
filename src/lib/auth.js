import { derivePasswordHash, getCookie, randomHex, safeEqualHex, sha256Hex, validMobile } from "./security.js";

const SESSION_COOKIE = "__Host-ppi_session";
const CSRF_COOKIE = "__Host-ppi_csrf";
const SESSION_DAYS = 14;

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}

function cookie(name, value, maxAge, httpOnly) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; SameSite=Lax${httpOnly ? "; HttpOnly" : ""}`;
}

async function recordAttempt(db, mobile, ipHash, succeeded) {
  await db.prepare("INSERT INTO login_attempts (id,mobile,ip_hash,succeeded) VALUES (?,?,?,?)")
    .bind(crypto.randomUUID(), mobile, ipHash, succeeded ? 1 : 0).run();
}

export async function login(request, env) {
  const body = await request.json().catch(() => null);
  const mobile = body?.mobile;
  const password = body?.password;
  if (!validMobile(mobile) || typeof password !== "string" || password.length < 1 || password.length > 256) {
    return json({ error: "मोबाइल नंबर या पासवर्ड सही प्रारूप में दर्ज करें।" }, 400);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipHash = await sha256Hex(ip);
  const attempts = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM login_attempts WHERE julianday(attempted_at) >= julianday('now','-15 minutes') AND (mobile=? OR ip_hash=?)"
  ).bind(mobile, ipHash).first();
  if ((attempts?.total || 0) >= 10) {
    return json({ error: "बहुत अधिक प्रयास हुए हैं। 15 मिनट बाद फिर कोशिश करें।" }, 429);
  }

  const customer = await env.DB.prepare(
    "SELECT c.id,c.mobile,c.password_hash,c.password_salt,c.status,c.role,p.id AS partner_id,p.partner_type,p.status AS partner_status FROM customers c LEFT JOIN partner_profiles p ON p.customer_id=c.id WHERE c.mobile=? LIMIT 1"
  ).bind(mobile).first();

  let valid = false;
  if (customer && customer.status === "active") {
    const supplied = await derivePasswordHash(password, customer.password_salt);
    valid = safeEqualHex(supplied, customer.password_hash);
  }
  await recordAttempt(env.DB, mobile, ipHash, valid);
  if (!valid) return json({ error: "मोबाइल नंबर या पासवर्ड गलत है।" }, 401);

  const sessionToken = randomHex(32);
  const csrfToken = randomHex(32);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await env.DB.prepare(
    "INSERT INTO customer_sessions (id,customer_id,token_hash,csrf_hash,expires_at) VALUES (?,?,?,?,?)"
  ).bind(sessionId, customer.id, await sha256Hex(sessionToken), await sha256Hex(csrfToken), expiresAt).run();

  const headers = new Headers();
  headers.append("Set-Cookie", cookie(SESSION_COOKIE, sessionToken, SESSION_DAYS * 86400, true));
  headers.append("Set-Cookie", cookie(CSRF_COOKIE, csrfToken, SESSION_DAYS * 86400, false));
  return json({ customer: { id: customer.id, mobile: customer.mobile, role: customer.role, partner_id: customer.partner_id, partner_type: customer.partner_type, partner_status: customer.partner_status } }, 200, headers);
}

export async function getSession(request, env, requireCsrf = false) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const session = await env.DB.prepare(
    "SELECT s.id,s.customer_id,s.csrf_hash,s.expires_at,c.mobile,c.status,c.role,p.id AS partner_id,p.partner_type,p.status AS partner_status FROM customer_sessions s JOIN customers c ON c.id=s.customer_id LEFT JOIN partner_profiles p ON p.customer_id=c.id WHERE s.token_hash=? AND julianday(s.expires_at) > julianday('now') LIMIT 1"
  ).bind(tokenHash).first();
  if (!session || session.status !== "active") return null;
  if (requireCsrf) {
    const csrf = getCookie(request, CSRF_COOKIE);
    const header = request.headers.get("X-CSRF-Token") || "";
    if (!csrf || !safeEqualHex(await sha256Hex(csrf), session.csrf_hash) ||
        !safeEqualHex(await sha256Hex(header), session.csrf_hash)) return null;
  }
  await env.DB.prepare("UPDATE customer_sessions SET last_seen_at=datetime('now') WHERE id=?").bind(session.id).run();
  return session;
}

export async function logout(request, env) {
  const session = await getSession(request, env, true);
  if (!session) return json({ error: "Session या सुरक्षा टोकन मान्य नहीं है।" }, 403);
  await env.DB.prepare("DELETE FROM customer_sessions WHERE id=?").bind(session.id).run();
  const headers = new Headers();
  headers.append("Set-Cookie", cookie(SESSION_COOKIE, "", 0, true));
  headers.append("Set-Cookie", cookie(CSRF_COOKIE, "", 0, false));
  return json({ ok: true }, 200, headers);
}

export function csrfCookieName() {
  return CSRF_COOKIE;
}
