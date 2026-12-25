import test from "node:test";
import assert from "node:assert/strict";
import { createPartner, listPartners, updatePartner } from "../src/lib/partners.js";

function mockDb({ customer = { id: "customer-2", status: "active" }, existing = null, parent = { id: "dist-1", partner_type: "distributor", status: "active" }, partner = { id: "ret-1", partner_type: "retailer", parent_partner_id: "dist-1", status: "pending" } } = {}) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          calls.push({ sql, values: this.values });
          if (sql.includes("SELECT id,status FROM customers")) return customer;
          if (sql.includes("SELECT id FROM partner_profiles WHERE customer_id")) return existing;
          if (sql.includes("SELECT id,partner_type,status FROM partner_profiles")) return parent;
          if (sql.includes("SELECT id,partner_type,parent_partner_id,status FROM partner_profiles")) return partner;
          return null;
        },
        async all() { calls.push({ sql, values: this.values }); return { results: [] }; },
        async run() { calls.push({ sql, values: this.values }); return { success: true }; }
      };
    }
  };
}
const request = (body) => new Request("https://portal.example/api/partners", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
});

test("ordinary customer cannot create partner", async () => {
  const DB = mockDb();
  const result = await createPartner(request({ partner_type: "distributor", mobile: "9876543210", business_name: "Shop" }), { DB }, { role: "customer", customer_id: "c1" });
  assert.equal(result.status, 403);
});

test("distributor cannot create another distributor", async () => {
  const DB = mockDb();
  const result = await createPartner(request({ partner_type: "distributor", mobile: "9876543210", business_name: "Shop" }), { DB }, { role: "customer", partner_type: "distributor", partner_status: "active", partner_id: "dist-1", customer_id: "c1" });
  assert.equal(result.status, 403);
});

test("distributor-created retailer is attached to that distributor and remains pending", async () => {
  const DB = mockDb();
  const result = await createPartner(request({ partner_type: "retailer", mobile: "9876543210", business_name: "Shop" }), { DB }, { role: "customer", partner_type: "distributor", partner_status: "active", partner_id: "dist-1", customer_id: "c1" });
  assert.equal(result.status, 201);
  const insert = DB.calls.find(x => x.sql.startsWith("INSERT INTO partner_profiles"));
  assert.equal(insert.values[3], "dist-1");
  assert.equal(insert.values[6], "pending");
});

test("admin cannot create a retailer without selecting a parent distributor", async () => {
  const DB = mockDb();
  const result = await createPartner(request({ partner_type: "retailer", mobile: "9876543210", business_name: "Shop" }), { DB }, { role: "admin", customer_id: "admin-1" });
  assert.equal(result.status, 400);
});

test("distributor cannot manage a retailer belonging to another distributor", async () => {
  const DB = mockDb({ partner: { id: "ret-1", partner_type: "retailer", parent_partner_id: "dist-other", status: "active" } });
  const req = new Request("https://portal.example/api/partners/ret-1", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "suspended" }) });
  const result = await updatePartner(req, { DB }, { role: "customer", partner_type: "distributor", partner_status: "active", partner_id: "dist-1", customer_id: "c1" }, "ret-1");
  assert.equal(result.status, 403);
});

test("distributor cannot activate a retailer", async () => {
  const DB = mockDb();
  const req = new Request("https://portal.example/api/partners/ret-1", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "active" }) });
  const result = await updatePartner(req, { DB }, { role: "customer", partner_type: "distributor", partner_status: "active", partner_id: "dist-1", customer_id: "c1" }, "ret-1");
  assert.equal(result.status, 403);
});

test("inactive distributor cannot view partner list", async () => {
  const DB = mockDb();
  const result = await listPartners({ DB }, { role: "customer", partner_type: "distributor", partner_status: "suspended", customer_id: "c1" });
  assert.equal(result.status, 403);
});

test("admin can list partner records", async () => {
  const DB = mockDb();
  const result = await listPartners({ DB }, { role: "admin", customer_id: "admin-1" });
  assert.equal(result.status, 200);
});