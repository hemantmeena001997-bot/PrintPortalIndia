const json = (data, status = 200) => Response.json(data, {
  status,
  headers: {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Cache-Control": "no-store"
  }
});

async function readBoundedJson(request) {
  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json") || !request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 8192) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch { return null; }
}

export async function listComplaints(env, actor) {
  const query = actor.role === "admin"
    ? "SELECT x.id,x.customer_id,c.mobile,x.subject,x.message,x.status,x.created_at,x.updated_at FROM complaints x JOIN customers c ON c.id=x.customer_id ORDER BY x.created_at DESC LIMIT 100"
    : "SELECT id,subject,message,status,created_at,updated_at FROM complaints WHERE customer_id=? ORDER BY created_at DESC LIMIT 25";
  const result = actor.role === "admin"
    ? await env.DB.prepare(query).all()
    : await env.DB.prepare(query).bind(actor.customer_id).all();
  return json({ complaints: result.results || [] });
}

export async function createComplaint(request, env, actor) {
  const body = await readBoundedJson(request);
  if (!body || typeof body.subject !== "string" || typeof body.message !== "string") return json({ error: "कृपया शिकायत का विषय और विवरण भरें।" }, 400);
  const subject = body.subject.trim();
  const message = body.message.trim();
  if (subject.length < 3 || subject.length > 100 || message.length < 10 || message.length > 2000) {
    return json({ error: "विषय 3–100 और विवरण 10–2000 अक्षरों के बीच होना चाहिए।" }, 400);
  }
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO complaints (id,customer_id,subject,message) VALUES (?,?,?,?)")
    .bind(id, actor.customer_id, subject, message).run();
  return json({ ok: true, id, status: "open" }, 201);
}

export async function updateComplaint(request, env, actor, complaintId) {
  if (actor.role !== "admin") return json({ error: "केवल Admin शिकायत का status बदल सकता है।" }, 403);
  const body = await readBoundedJson(request);
  const allowed = ["open", "in_progress", "resolved", "closed"];
  if (!body || !allowed.includes(body.status)) return json({ error: "मान्य शिकायत स्थिति चुनें।" }, 400);
  const current = await env.DB.prepare("SELECT id,status FROM complaints WHERE id=?").bind(complaintId).first();
  if (!current) return json({ error: "शिकायत नहीं मिली।" }, 404);
  await env.DB.prepare("UPDATE complaints SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(body.status, complaintId).run();
  await env.DB.prepare("INSERT INTO complaint_audit_log (id,complaint_id,actor_customer_id,old_status,new_status) VALUES (?,?,?,?,?)")
    .bind(crypto.randomUUID(), complaintId, actor.customer_id, current.status, body.status).run();
  return json({ ok: true, status: body.status });
}
