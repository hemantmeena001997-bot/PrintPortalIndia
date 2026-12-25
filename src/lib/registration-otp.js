import { derivePasswordHash, randomHex, sha256Hex, validMobile } from "./security.js";

const json = (data, status = 200) => Response.json(data, { status, headers: {
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY", "Cache-Control": "no-store"
} });
const providerUrl = "https://api-diotp.diorbit.com/v1";
async function providerCall(path, env, body, extraHeaders = {}) {
  const response = await fetch(providerUrl + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.DIOTP_API_KEY}`, "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000)
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
async function readBody(request) {
  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json") || !request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 16384) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch { return null; }
}
function providerError(result) {
  const code = result.data?.error?.code;
  if (result.status === 401) return "SMS सेवा की API key मान्य नहीं है। Admin को DiOTP key जाँचनी होगी।";
  if (result.status === 429) return "इस मोबाइल पर OTP की सीमा पूरी हो गई है। कुछ समय बाद प्रयास करें।";
  if (code === "invalid_code") return "OTP गलत है।";
  if (code === "expired" || code === "not_pending") return "OTP की समय-सीमा समाप्त हो गई है। नया OTP लें।";
  return "OTP सेवा अभी अनुरोध पूरा नहीं कर सकी। थोड़ी देर बाद प्रयास करें।";
}

export async function sendRegistrationOtp(request, env) {
  if (!env.DB || !env.DIOTP_API_KEY) return json({ error: "मोबाइल सत्यापन सेवा अभी configure नहीं है।" }, 503);
  if (!sameOrigin(request)) return json({ error: "अनुरोध स्वीकार नहीं हुआ।" }, 403);
  const body = await readBody(request);
  if (!validMobile(body?.mobile)) return json({ error: "10 अंकों का सही मोबाइल नंबर दर्ज करें।" }, 400);
  const mobile = body.mobile;
  const existing = await env.DB.prepare("SELECT id FROM customers WHERE mobile=? LIMIT 1").bind(mobile).first();
  if (existing) return json({ error: "इस मोबाइल नंबर से अकाउंट पहले से मौजूद है। Login करें।" }, 409);
  const ipHash = await sha256Hex(request.headers.get("CF-Connecting-IP") || "unknown");
  const limits = await env.DB.prepare(`SELECT
    SUM(CASE WHEN mobile=? AND julianday(created_at)>=julianday('now','-30 seconds') THEN 1 ELSE 0 END) AS recent_mobile,
    SUM(CASE WHEN mobile=? AND julianday(created_at)>=julianday('now','-1 hour') THEN 1 ELSE 0 END) AS hourly_mobile,
    SUM(CASE WHEN ip_hash=? AND julianday(created_at)>=julianday('now','-1 hour') THEN 1 ELSE 0 END) AS hourly_ip
    FROM registration_otp_challenges WHERE send_attempt=1`).bind(mobile, mobile, ipHash).first();
  if ((limits?.recent_mobile || 0) > 0) return json({ error: "कृपया नया OTP लेने से पहले 30 सेकंड प्रतीक्षा करें।" }, 429);
  if ((limits?.hourly_mobile || 0) >= 5 || (limits?.hourly_ip || 0) >= 20) return json({ error: "बहुत अधिक OTP अनुरोध हुए हैं। बाद में प्रयास करें।" }, 429);

  const challengeId = randomHex(32);
  const challengeHash = await sha256Hex(challengeId);
  const localId = crypto.randomUUID();
  await env.DB.prepare(`INSERT INTO registration_otp_challenges
    (id,challenge_hash,mobile,ip_hash,send_attempt,status,created_at,expires_at)
    VALUES (?,?,?,?,1,'sending',datetime('now'),datetime('now','+5 minutes'))`)
    .bind(localId, challengeHash, mobile, ipHash).run();

  let sent;
  try {
    sent = await providerCall("/otp/send", env, {
      to: mobile, country_code: 91, channel: "sms", purpose: "signup", digits: 6
    }, { "Idempotency-Key": crypto.randomUUID() });
  } catch {
    await env.DB.prepare("UPDATE registration_otp_challenges SET status='failed' WHERE id=?").bind(localId).run();
    return json({ error: "SMS सेवा से संपर्क नहीं हो पाया। बाद में प्रयास करें।" }, 502);
  }
  const requestId = sent.data?.request_id;
  if (!sent.ok || typeof requestId !== "string" || requestId.length > 128) {
    await env.DB.prepare("UPDATE registration_otp_challenges SET status='failed' WHERE id=?").bind(localId).run();
    return json({ error: providerError(sent) }, sent.status === 429 ? 429 : 502);
  }
  await env.DB.prepare("UPDATE registration_otp_challenges SET provider_request_id=?,status='pending' WHERE id=?")
    .bind(requestId, localId).run();
  return json({ ok: true, challenge_id: challengeId, expires_in_seconds: 300, resend_after_seconds: 30, message: "OTP भेज दिया गया है।" }, 200);
}

export async function verifyRegistrationOtp(request, env) {
  if (!env.DB || !env.DIOTP_API_KEY) return json({ error: "मोबाइल सत्यापन सेवा अभी configure नहीं है।" }, 503);
  if (!sameOrigin(request)) return json({ error: "अनुरोध स्वीकार नहीं हुआ।" }, 403);
  const body = await readBody(request);
  if (typeof body?.challenge_id !== "string" || !/^[a-f0-9]{64}$/.test(body.challenge_id) ||
      typeof body?.code !== "string" || !/^\d{6}$/.test(body.code)) {
    return json({ error: "6 अंकों का OTP सही दर्ज करें।" }, 400);
  }
  const challengeHash = await sha256Hex(body.challenge_id);
  const challenge = await env.DB.prepare(`SELECT id,provider_request_id,status,expires_at,attempts
    FROM registration_otp_challenges WHERE challenge_hash=? AND status='pending'
    AND julianday(expires_at)>julianday('now') LIMIT 1`).bind(challengeHash).first();
  if (!challenge?.provider_request_id) return json({ error: "OTP नहीं मिला या उसकी समय-सीमा समाप्त हो गई। नया OTP लें।" }, 410);
  if ((challenge.attempts || 0) >= 5) return json({ error: "OTP प्रयासों की सीमा पूरी हो गई। नया OTP लें।" }, 429);
  let result;
  try {
    result = await providerCall("/otp/verify", env, { request_id: challenge.provider_request_id, code: body.code });
  } catch {
    return json({ error: "OTP सत्यापन सेवा से संपर्क नहीं हो पाया।" }, 502);
  }
  if (!result.ok || result.data?.verified !== true) {
    if (result.data?.error?.code === "invalid_code") {
      await env.DB.prepare("UPDATE registration_otp_challenges SET attempts=attempts+1 WHERE id=? AND status='pending'").bind(challenge.id).run();
    } else if (result.data?.error?.code === "expired" || result.data?.error?.code === "not_pending" || result.data?.error?.code === "too_many_attempts") {
      await env.DB.prepare("UPDATE registration_otp_challenges SET status='expired' WHERE id=?").bind(challenge.id).run();
    }
    return json({ error: providerError(result) }, result.status === 429 ? 429 : result.status === 410 ? 410 : 400);
  }
  await env.DB.prepare("UPDATE registration_otp_challenges SET status='verified',verified_at=datetime('now') WHERE id=? AND status='pending'")
    .bind(challenge.id).run();
  return json({ ok: true, verified: true, message: "मोबाइल नंबर सत्यापित हो गया। अब पासवर्ड बनाएँ।" });
}

export async function completeRegistration(request, env) {
  if (!env.DB || !env.DIOTP_API_KEY) return json({ error: "मोबाइल सत्यापन सेवा अभी configure नहीं है।" }, 503);
  if (!sameOrigin(request)) return json({ error: "अनुरोध स्वीकार नहीं हुआ।" }, 403);
  const body = await readBody(request);
  if (typeof body?.challenge_id !== "string" || !/^[a-f0-9]{64}$/.test(body.challenge_id) ||
      typeof body?.password !== "string" || body.password.length < 12 || body.password.length > 256) {
    return json({ error: "पासवर्ड कम से कम 12 और अधिकतम 256 अक्षर का होना चाहिए।" }, 400);
  }
  const challengeHash = await sha256Hex(body.challenge_id);
  const challenge = await env.DB.prepare(`SELECT id,mobile FROM registration_otp_challenges
    WHERE challenge_hash=? AND status='verified' AND julianday(verified_at)>=julianday('now','-10 minutes') LIMIT 1`)
    .bind(challengeHash).first();
  if (!challenge) return json({ error: "पहले मोबाइल OTP सत्यापित करें या नया OTP लें।" }, 403);
  const exists = await env.DB.prepare("SELECT id FROM customers WHERE mobile=? LIMIT 1").bind(challenge.mobile).first();
  if (exists) return json({ error: "इस मोबाइल नंबर का अकाउंट पहले से मौजूद है।" }, 409);
  const id = crypto.randomUUID(), salt = randomHex(16);
  const passwordHash = await derivePasswordHash(body.password, salt);
  try {
    const inserted = await env.DB.prepare(`INSERT INTO customers (id,mobile,password_hash,password_salt,status,role)
      SELECT ?,?,?,?,'active','customer'
      WHERE EXISTS (SELECT 1 FROM registration_otp_challenges WHERE id=? AND status='verified')
      AND NOT EXISTS (SELECT 1 FROM customers WHERE mobile=?)`)
      .bind(id, challenge.mobile, passwordHash, salt, challenge.id, challenge.mobile).run();
    if ((inserted.meta?.changes ?? inserted.changes ?? 0) !== 1) return json({ error: "अकाउंट नहीं बन पाया। OTP फिर से सत्यापित करें।" }, 409);
    await env.DB.prepare("UPDATE registration_otp_challenges SET status='consumed' WHERE id=? AND status='verified'").bind(challenge.id).run();
    return json({ ok: true, message: "रजिस्ट्रेशन पूरा हुआ। अब मोबाइल और पासवर्ड से Login करें।" }, 201);
  } catch (error) {
    if (String(error?.message || "").toLowerCase().includes("unique")) return json({ error: "इस मोबाइल नंबर का अकाउंट पहले से मौजूद है।" }, 409);
    throw error;
  }
}

export async function checkDiotpAccount(env) {
  if (!env.DB) return json({ error: "सेवा उपलब्ध नहीं है।" }, 503);
  if (!env.DIOTP_API_KEY) return json({ ok: false, configured: false, message: "DiOTP Secret configure नहीं है।" }, 503);
  try {
    const response = await fetch(providerUrl + "/me", {
      method: "GET",
      headers: { Authorization: `Bearer ${env.DIOTP_API_KEY}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) return json({ ok: false, configured: true, valid_key: false, message: "DiOTP API key अमान्य या revoke हो चुकी है।" }, 502);
    if (!response.ok || !data?.client || !["trial", "pending_review", "live", "suspended"].includes(data.client.status)) {
      return json({ ok: false, configured: true, valid_key: false, message: "DiOTP account status सत्यापित नहीं हो सका।" }, 502);
    }
    return json({
      ok: true, configured: true, valid_key: true,
      account_status: data.client.status,
      account_name: typeof data.client.name === "string" ? data.client.name.slice(0, 80) : null,
      key_name: typeof data.key?.name === "string" ? data.key.name.slice(0, 80) : null,
      can_send_to_any_number: data.client.status === "live",
      message: data.client.status === "live"
        ? "DiOTP key सही है और account Live है।"
        : data.client.status === "trial"
          ? "DiOTP key सही है; account Test Mode में है। केवल verified नंबर पर test OTP भेज सकते हैं।"
          : data.client.status === "pending_review"
            ? "DiOTP key सही है; Live approval अभी pending है।"
            : "DiOTP account suspended है; sending बंद है।"
    });
  } catch {
    return json({ ok: false, configured: true, message: "DiOTP से सुरक्षित संपर्क नहीं हो पाया।" }, 502);
  }
}
