import test from "node:test";
import assert from "node:assert/strict";
import { createOrder, listOrders, updateOrder } from "../src/lib/orders.js";

function mockDb({ service = { service_code: "pan" }, order = { id: "order-1", status: "received" } } = {}) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          calls.push({ sql, values: this.values });
          if (sql.includes("FROM service_catalog")) return service;
          if (sql.includes("FROM print_orders")) return order;
          return null;
        },
        async all() { calls.push({ sql, values: this.values }); return { results: [] }; },
        async run() { calls.push({ sql, values: this.values }); return { success: true }; }
      };
    }
  };
}
const request = (body, method = "POST") => new Request("https://portal.example/api/orders", {
  method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
});

test("customer order accepts enabled service and ignores any client amount", async () => {
  const DB = mockDb();
  const response = await createOrder(request({ service_code: "pan", description: "Please help with PAN print", quantity: 2, amount_paise: 1 }), { DB }, { customer_id: "customer-1" });
  assert.equal(response.status, 201);
  const insert = DB.calls.find(x => x.sql.startsWith("INSERT INTO print_orders"));
  assert.equal(insert.values[4], 2);
  assert.match(insert.sql, /VALUES \(\?,\?,\?,\?,\?,0,'received'\)/);
  assert.equal(DB.calls.some(x => x.sql.includes("order_audit_log")), true);
});

test("order rejects unavailable service", async () => {
  const response = await createOrder(request({ service_code: "pan", description: "Please help with PAN print" }), { DB: mockDb({ service: null }) }, { customer_id: "customer-1" });
  assert.equal(response.status, 400);
});

test("order rejects invalid quantity and short description", async () => {
  for (const body of [
    { service_code: "pan", description: "short", quantity: 1 },
    { service_code: "pan", description: "Please print this document", quantity: 0 }
  ]) {
    const response = await createOrder(request(body), { DB: mockDb() }, { customer_id: "customer-1" });
    assert.equal(response.status, 400);
  }
});

test("customer order list is scoped to the signed-in customer", async () => {
  const DB = mockDb();
  await listOrders({ DB }, { role: "customer", customer_id: "customer-9" });
  assert.equal(DB.calls[0].sql.includes("WHERE customer_id=?"), true);
  assert.deepEqual(DB.calls[0].values, ["customer-9"]);
});

test("non-admin cannot change order status", async () => {
  const response = await updateOrder(request({ status: "processing" }), { DB: mockDb() }, { role: "customer", customer_id: "customer-1" }, "order-1");
  assert.equal(response.status, 403);
});

test("admin can set quote and update status with audit", async () => {
  const DB = mockDb();
  const response = await updateOrder(request({ status: "processing", quoted_amount_paise: 12500 }), { DB }, { role: "admin", customer_id: "admin-1" }, "order-1");
  assert.equal(response.status, 200);
  assert.equal(DB.calls.some(x => x.sql.includes("quoted_amount_paise=?,amount_paise=?")), true);
  assert.equal(DB.calls.some(x => x.sql.includes("order_audit_log")), true);
});
