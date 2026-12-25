import test from "node:test";
import assert from "node:assert/strict";
import { bootstrapAdmin, adminBootstrapStatus } from "../src/lib/admin-bootstrap.js";

function dbMock({ attempts = 0, admins = 0, insertChanges = 1 } = {}) {
  const calls = [];
  return { calls, prepare(sql) { return { values: [], bind(...values) { this.values = values; return this; }, async first() { calls.push({ sql, values: this.values }); if (sql.includes("COUNT(*)") && sql.includes("__admin_bootstrap__")) return { total: attempts }; if (sql.includes("COUNT(*)") && sql.includes("role='admin'")) return { total: admins }; return null; }, async run() { calls.push({ sql, values: this.values }); if (sql.startsWith("INSERT INTO customers")) return { meta: { changes: insertChanges } }; return { meta: { changes: 1 } }; } }; } };
}
const makeRequest = (token, body) => new Request("https://portal.example/api/admin/bootstrap", { method: "POST", headers: { "Content-Type": "application/json", "X-Admin-Bootstrap-Token": token, "CF-Connecting-IP": "192.0.2.10" }, body: JSON.stringify(body) });

test("Admin bootstrap is unavailable until a secret is configured", async () => {
  const response = await adminBootstrapStatus({ DB: dbMock() });
  assert.deepEqual(await response.json(), { available: false });
});
test("Admin bootstrap rejects a wrong setup code", async () => {
  const response = await bootstrapAdmin(makeRequest("wrong-code", { mobile: "9876543210", password: "LongPassword#123" }), { DB: dbMock(), ADMIN_BOOTSTRAP_TOKEN: "a".repeat(64) });
  assert.equal(response.status, 400);
});
test("Admin bootstrap rejects short passwords", async () => {
  const response = await bootstrapAdmin(makeRequest("a".repeat(64), { mobile: "9876543210", password: "short" }), { DB: dbMock(), ADMIN_BOOTSTRAP_TOKEN: "a".repeat(64) });
  assert.equal(response.status, 400);
});
test("Admin bootstrap creates exactly one active Admin", async () => {
  const DB = dbMock();
  const response = await bootstrapAdmin(makeRequest("a".repeat(64), { mobile: "9876543210", password: "LongPassword#123" }), { DB, ADMIN_BOOTSTRAP_TOKEN: "a".repeat(64) });
  assert.equal(response.status, 201);
  const insert = DB.calls.find(x => x.sql.startsWith("INSERT INTO customers"));
  assert.match(insert.sql, /'active','admin'/);
  assert.equal(insert.values[1], "9876543210");
});
test("Admin bootstrap is blocked after an Admin exists", async () => {
  const response = await bootstrapAdmin(makeRequest("a".repeat(64), { mobile: "9876543210", password: "LongPassword#123" }), { DB: dbMock({ admins: 1 }), ADMIN_BOOTSTRAP_TOKEN: "a".repeat(64) });
  assert.equal(response.status, 409);
});
test("Admin bootstrap applies an IP attempt limit", async () => {
  const response = await bootstrapAdmin(makeRequest("a".repeat(64), { mobile: "9876543210", password: "LongPassword#123" }), { DB: dbMock({ attempts: 5 }), ADMIN_BOOTSTRAP_TOKEN: "a".repeat(64) });
  assert.equal(response.status, 429);
});