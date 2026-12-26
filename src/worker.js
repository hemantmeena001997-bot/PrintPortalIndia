import { getSession, login, logout } from "./lib/auth.js";
import { adminBootstrapStatus, bootstrapAdmin } from "./lib/admin-bootstrap.js";
import { lookupPanByAadhaar } from "./lib/pan-lookup.js";

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cache-Control": "no-store"
};

function reply(data, status = 200) {
  return Response.json(data, { status, headers: SECURITY_HEADERS });
}

async function readJson(request) {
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
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

async function api(request, env) {
  if (!env.DB) return reply({ error: "सेवा अस्थायी रूप से उपलब्ध नहीं है।" }, 503);
  const url = new URL(request.url);

  if (request.method === "GET" && url.pathname === "/api/health") {
    return reply({ status: "ok", service: "PrintPortalIndia PAN Lookup" });
  }
  if (request.method === "GET" && url.pathname === "/api/admin/bootstrap/status") {
    return await adminBootstrapStatus(env);
  }
  if (request.method === "POST" && url.pathname === "/api/admin/bootstrap") {
    const body = await readJson(request);
    if (!body) return reply({ error: "अमान्य अनुरोध।" }, 400);
    return await bootstrapAdmin(request, env, body);
  }
  if (request.method === "POST" && url.pathname === "/api/login") {
    const body = await readJson(request);
    if (!body) return reply({ error: "अमान्य अनुरोध।" }, 400);
    const result = await login(new Request(request, { body: JSON.stringify(body) }), env);
    const headers = new Headers(SECURITY_HEADERS);
    for (const [key, value] of result.headers) headers.append(key, value);
    return new Response(result.body, { status: result.status, headers });
  }
  if (request.method === "GET" && url.pathname === "/api/me") {
    const session = await getSession(request, env);
    if (!session) return reply({ error: "कृपया लॉगिन करें।" }, 401);
    return reply({ customer: { id: session.customer_id, mobile: session.mobile, role: session.role } });
  }
  if (request.method === "POST" && url.pathname === "/api/logout") {
    const result = await logout(request, env);
    const headers = new Headers(SECURITY_HEADERS);
    for (const [key, value] of result.headers) headers.append(key, value);
    return new Response(result.body, { status: result.status, headers });
  }

  if (request.method === "POST" && url.pathname === "/api/pan/aadhaar-lookup") {
    const session = await getSession(request, env, true);
    if (!session) return reply({ error: "PAN lookup के लिए पहले login करें।" }, 401);
    const body = await readJson(request);
    if (!body || typeof body.aadhaar !== "string" || body.consent !== true) {
      return reply({ error: "Aadhaar lookup के लिए सही नंबर और स्पष्ट सहमति आवश्यक है।" }, 400);
    }
    const result = await lookupPanByAadhaar(env, body.aadhaar.trim(), session.customer_id);
    const outcome = result.status === 200 ? "success"
      : result.status === 404 ? "no_match"
      : result.status === 428 ? "provider_requires_verification"
      : result.status === 429 ? "rate_limited"
      : result.body?.code === "PAN_PROVIDER_CONNECTION_FAILED" ? "connection_error"
      : "provider_error";
    try {
      await env.DB.prepare("INSERT INTO pan_lookup_audit (id, customer_id, outcome) VALUES (?, ?, ?)")
        .bind(crypto.randomUUID(), session.customer_id, outcome).run();
    } catch {
      return reply({ error: "सुरक्षा audit सेवा उपलब्ध नहीं है; lookup रोका गया।", code: "PAN_AUDIT_UNAVAILABLE" }, 503);
    }
    return reply(result.body, result.status);
  }

  return reply({ error: "यह API मार्ग उपलब्ध नहीं है।" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(request, env);
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(SECURITY_HEADERS)) headers.set(key, value);
      headers.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      console.error(JSON.stringify({ message: "request failed", path: url.pathname, error: error instanceof Error ? error.message : "unknown" }));
      return reply({ error: "आंतरिक त्रुटि। कृपया बाद में प्रयास करें।" }, 500);
    }
  }
};
