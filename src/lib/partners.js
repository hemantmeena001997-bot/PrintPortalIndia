import { validMobile } from "./security.js";
const json = (data, status = 200) => Response.json(data, { status, headers: { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY", "Cache-Control": "no-store" } });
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
      if (total > 16384) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch { return null; }
}
async function audit(db, actorId, partnerId, action, details = "") {
  await db.prepare("INSERT INTO partner_audit_log (id,actor_customer_id,partner_id,action,details) VALUES (?,?,?,?,?)")
    .bind(crypto.randomUUID(), actorId, partnerId, action, details.slice(0, 500)).run();
}
export async function listPartners(env, actor) {
  if (actor.role !== "admin" && (actor.partner_type !== "distributor" || actor.partner_status !== "active")) {
    return json({ error: "Partner सूची देखने का अधिकार केवल Admin या सक्रिय Distributor को है।" }, 403);
  }
  const query = actor.role === "admin"
    ? "SELECT p.id,p.partner_type,p.parent_partner_id,p.business_name,p.contact_person,p.status,p.created_at,c.mobile FROM partner_profiles p JOIN customers c ON c.id=p.customer_id ORDER BY p.created_at DESC LIMIT 500"
    : "SELECT p.id,p.partner_type,p.parent_partner_id,p.business_name,p.contact_person,p.status,p.created_at,c.mobile FROM partner_profiles p JOIN customers c ON c.id=p.customer_id WHERE p.parent_partner_id=(SELECT id FROM partner_profiles WHERE customer_id=? AND partner_type='distributor') ORDER BY p.created_at DESC LIMIT 500";
  const result = actor.role === "admin" ? await env.DB.prepare(query).all() : await env.DB.prepare(query).bind(actor.customer_id).all();
  return json({ partners: result.results || [] });
}
export async function createPartner(request, env, actor) {
  const body = await readBoundedJson(request);
  const type = body?.partner_type, mobile = body?.mobile;
  const name = typeof body?.business_name === "string" ? body.business_name.trim() : "";
  const contact = typeof body?.contact_person === "string" ? body.contact_person.trim() : "";
  if (!["distributor","retailer"].includes(type) || !validMobile(mobile) || name.length < 2 || name.length > 120 || contact.length > 100)
    return json({ error: "साझेदार का प्रकार, 10 अंकों का मोबाइल और व्यवसाय का नाम सही भरें।" }, 400);
  let parentId = null;
  if (actor.role === "admin") {
    if (type === "retailer" && !body.parent_partner_id) return json({ error: "Retailer को किसी सक्रिय Distributor से जोड़ना आवश्यक है।" }, 400);
    if (type === "retailer" && body.parent_partner_id) {
      const parent = await env.DB.prepare("SELECT id,partner_type,status FROM partner_profiles WHERE id=?").bind(String(body.parent_partner_id)).first();
      if (!parent || parent.partner_type !== "distributor" || parent.status !== "active") return json({ error: "Retailer के लिए सक्रिय Distributor चुनें।" }, 400);
      parentId = parent.id;
    }
  } else {
    if (actor.partner_type !== "distributor" || actor.partner_status !== "active" || type !== "retailer")
      return json({ error: "केवल सक्रिय Distributor अपने Retailer बना सकता है।" }, 403);
    parentId = actor.partner_id;
  }
  const customer = await env.DB.prepare("SELECT id,status FROM customers WHERE mobile=?").bind(mobile).first();
  if (!customer || customer.status !== "active") return json({ error: "इस मोबाइल का सक्रिय ग्राहक खाता पहले होना चाहिए।" }, 404);
  const existing = await env.DB.prepare("SELECT id FROM partner_profiles WHERE customer_id=?").bind(customer.id).first();
  if (existing) return json({ error: "इस ग्राहक का Partner profile पहले से मौजूद है।" }, 409);
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO partner_profiles (id,customer_id,partner_type,parent_partner_id,business_name,contact_person,status,created_by_customer_id) VALUES (?,?,?,?,?,?,?,?)")
    .bind(id, customer.id, type, parentId, name, contact, "pending", actor.customer_id).run();
  await audit(env.DB, actor.customer_id, id, "created", JSON.stringify({ partner_type: type, parent_partner_id: parentId }));
  return json({ ok: true, partner_id: id, status: "pending", message: "साझेदार अनुरोध बनाया गया है; Admin approval के बाद सक्रिय होगा।" }, 201);
}
export async function updatePartner(request, env, actor, partnerId) {
  const body = await readBoundedJson(request);
  if (!body || !["active","suspended","closed"].includes(body.status)) return json({ error: "मान्य स्थिति चुनें।" }, 400);
  const partner = await env.DB.prepare("SELECT id,partner_type,parent_partner_id,status FROM partner_profiles WHERE id=?").bind(partnerId).first();
  if (!partner) return json({ error: "Partner नहीं मिला।" }, 404);
  if (actor.role !== "admin") {
    if (actor.partner_type !== "distributor" || actor.partner_status !== "active" || partner.partner_type !== "retailer" || partner.parent_partner_id !== actor.partner_id)
      return json({ error: "आप केवल अपने Retailer को manage कर सकते हैं।" }, 403);
    if (body.status !== "suspended" && body.status !== "closed") return json({ error: "Retailer को सक्रिय करने का अधिकार केवल Admin के पास है।" }, 403);
  }
  const action = body.status === "active" ? "activated" : body.status === "closed" ? "closed" : "suspended";
  await env.DB.prepare("UPDATE partner_profiles SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(body.status, partnerId).run();
  await audit(env.DB, actor.customer_id, partnerId, action);
  return json({ ok: true, status: body.status });
}