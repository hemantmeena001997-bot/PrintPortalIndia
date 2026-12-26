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

async function audit(db, orderId, actorId, action, oldStatus, newStatus, quote) {
  await db.prepare("INSERT INTO order_audit_log (id,order_id,actor_customer_id,action,old_status,new_status,quoted_amount_paise) VALUES (?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), orderId, actorId, action, oldStatus, newStatus, quote).run();
}

export async function listOrders(env, actor) {
  const query = actor.role === "admin"
    ? "SELECT o.id,o.customer_id,c.mobile,o.service_code,o.description,o.quantity,o.amount_paise,o.quoted_amount_paise,o.status,o.created_at,o.updated_at FROM print_orders o JOIN customers c ON c.id=o.customer_id ORDER BY o.created_at DESC LIMIT 100"
    : "SELECT id,service_code,description,quantity,amount_paise,quoted_amount_paise,status,created_at,updated_at FROM print_orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 25";
  const result = actor.role === "admin"
    ? await env.DB.prepare(query).all()
    : await env.DB.prepare(query).bind(actor.customer_id).all();
  return json({ orders: result.results || [] });
}

export async function createOrder(request, env, actor) {
  const body = await readBoundedJson(request);
  const serviceCode = typeof body?.service_code === "string" ? body.service_code.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const quantity = body?.quantity === undefined ? 1 : body.quantity;
  if (!/^[a-z0-9-]{2,50}$/.test(serviceCode) || description.length < 5 || description.length > 500 ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return json({ error: "सेवा, विवरण (5–500 अक्षर) और मात्रा (1–100) सही भरें।" }, 400);
  }
  const service = await env.DB.prepare("SELECT service_code FROM service_catalog WHERE service_code=? AND enabled=1").bind(serviceCode).first();
  if (!service) return json({ error: "यह सेवा अभी ऑर्डर के लिए उपलब्ध नहीं है।" }, 400);
  const id = crypto.randomUUID();
  // No customer-supplied amount is trusted. Admin confirms any payable quote separately.
  await env.DB.prepare("INSERT INTO print_orders (id,customer_id,service_code,description,quantity,amount_paise,status) VALUES (?,?,?,?,?,0,'received')")
    .bind(id, actor.customer_id, serviceCode, description, quantity).run();
  await audit(env.DB, id, actor.customer_id, "created", null, "received", null);
  return json({ ok: true, order_id: id, status: "received", message: "ऑर्डर अनुरोध दर्ज हुआ। कीमत और उपलब्धता Admin पुष्टि के बाद बताई जाएगी।" }, 201);
}

export async function updateOrder(request, env, actor, orderId) {
  if (actor.role !== "admin") return json({ error: "केवल Admin ऑर्डर अपडेट कर सकता है।" }, 403);
  const body = await readBoundedJson(request);
  const allowed = ["received", "processing", "ready", "completed", "cancelled"];
  if (!body || !allowed.includes(body.status)) return json({ error: "मान्य ऑर्डर स्थिति चुनें।" }, 400);
  const hasQuote = Object.prototype.hasOwnProperty.call(body, "quoted_amount_paise");
  if (hasQuote && (!Number.isSafeInteger(body.quoted_amount_paise) || body.quoted_amount_paise < 0 || body.quoted_amount_paise > 100000000)) {
    return json({ error: "कोट की गई राशि 0 से ₹10,00,000 के बीच paise में दें।" }, 400);
  }
  const current = await env.DB.prepare("SELECT id,status FROM print_orders WHERE id=?").bind(orderId).first();
  if (!current) return json({ error: "ऑर्डर नहीं मिला।" }, 404);
  if (hasQuote) {
    await env.DB.prepare("UPDATE print_orders SET status=?,quoted_amount_paise=?,amount_paise=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
      .bind(body.status, body.quoted_amount_paise, body.quoted_amount_paise, orderId).run();
  } else {
    await env.DB.prepare("UPDATE print_orders SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
      .bind(body.status, orderId).run();
  }
  await audit(env.DB, orderId, actor.customer_id, hasQuote ? "quote_set" : "status_changed", current.status, body.status, hasQuote ? body.quoted_amount_paise : null);
  return json({ ok: true, status: body.status, quoted_amount_paise: hasQuote ? body.quoted_amount_paise : null });
}
