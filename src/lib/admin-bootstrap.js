import { derivePasswordHash, randomHex, safeEqualHex, sha256Hex, validMobile } from "./security.js";
const json = (data, status = 200) => Response.json(data, { status, headers: { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY", "Cache-Control": "no-store" } });
export async function adminBootstrapStatus(env) {
  if (!env.DB) return json({ available: false }, 503);
  const row = await env.DB.prepare("SELECT COUNT(*) AS total FROM customers WHERE role='admin'").first();
  return json({ available: Boolean(env.ADMIN_BOOTSTRAP_TOKEN) && (row?.total || 0) === 0 });
}
export async function bootstrapAdmin(request, env, parsedBody = undefined) {
  if (!env.DB) return json({ error: "सेवा उपलब्ध नहीं है।" }, 503);
  if (typeof env.ADMIN_BOOTSTRAP_TOKEN !== "string" || env.ADMIN_BOOTSTRAP_TOKEN.length < 32) return json({ error: "Admin का सुरक्षित प्रारंभिक सेटअप configure नहीं है।" }, 503);
  const ipHash = await sha256Hex(request.headers.get("CF-Connecting-IP") || "unknown");
  const attempts = await env.DB.prepare("SELECT COUNT(*) AS total FROM login_attempts WHERE mobile='__admin_bootstrap__' AND ip_hash=? AND succeeded=0 AND julianday(attempted_at)>=julianday('now','-1 hour')").bind(ipHash).first();
  if ((attempts?.total || 0) >= 5) return json({ error: "बहुत अधिक प्रयास हुए। एक घंटे बाद फिर कोशिश करें।" }, 429);
  const body = parsedBody === undefined ? await request.json().catch(() => null) : parsedBody;
  const token = request.headers.get("X-Admin-Bootstrap-Token") || "";
  const tokenValid = safeEqualHex(await sha256Hex(token), await sha256Hex(env.ADMIN_BOOTSTRAP_TOKEN));
  const valid = tokenValid && validMobile(body?.mobile) && typeof body?.password === "string" && body.password.length >= 12 && body.password.length <= 256;
  await env.DB.prepare("INSERT INTO login_attempts (id,mobile,ip_hash,succeeded) VALUES (?,?,?,?)").bind(crypto.randomUUID(), "__admin_bootstrap__", ipHash, valid ? 1 : 0).run();
  if (!valid) return json({ error: "Setup code, mobile number या password मान्य नहीं है। Password कम से कम 12 अक्षर का होना चाहिए।" }, 400);
  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM customers WHERE role='admin'").first();
  if ((existing?.total || 0) !== 0) return json({ error: "Admin account पहले से मौजूद है।" }, 409);
  const id = crypto.randomUUID(), salt = randomHex(16);
  let passwordHash;
  try {
    passwordHash = await derivePasswordHash(body.password, salt);
  } catch (error) {
    console.error("ADMIN_BOOTSTRAP_STAGE_FAILED", { stage: "password_hash", name: error?.name || "Error" });
    return json({ error: "Admin password सुरक्षित रूप से तैयार नहीं हो पाया।", code: "ADMIN_HASH_FAILED" }, 500);
  }
  try {
    const result = await env.DB.prepare("INSERT INTO customers (id,mobile,password_hash,password_salt,status,role) SELECT ?,?,?,?,'active','admin' WHERE NOT EXISTS (SELECT 1 FROM customers WHERE role='admin')").bind(id, body.mobile, passwordHash, salt).run();
    if ((result.meta?.changes ?? result.changes ?? 0) !== 1) return json({ error: "Admin setup पहले ही पूरा हो चुका है।" }, 409);
  } catch (error) {
    if (String(error?.message || "").toLowerCase().includes("unique")) return json({ error: "इस मोबाइल नंबर का account पहले से मौजूद है या Admin setup पूरा हो चुका है।" }, 409);
    console.error("ADMIN_BOOTSTRAP_STAGE_FAILED", { stage: "database_insert", name: error?.name || "Error" });
    return json({ error: "Admin account Database में सुरक्षित नहीं हो पाया।", code: "ADMIN_DB_INSERT_FAILED" }, 500);
  }
  return json({ ok: true, message: "Admin account सुरक्षित रूप से बन गया। अब Login कर सकते हैं।" }, 201);
}