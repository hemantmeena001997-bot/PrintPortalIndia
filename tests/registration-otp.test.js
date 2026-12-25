import test from "node:test";
import assert from "node:assert/strict";
import { sendRegistrationOtp, verifyRegistrationOtp } from "../src/lib/registration-otp.js";

function mockDb({ challenge = null } = {}) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          calls.push({ kind: "first", sql, values: this.values });
          if (sql.includes("FROM customers WHERE mobile")) return null;
          if (sql.includes("SUM(CASE")) return { recent_mobile: 0, hourly_mobile: 0, hourly_ip: 0 };
          if (sql.includes("FROM registration_otp_challenges WHERE challenge_hash")) return challenge;
          return null;
        },
        async run() { calls.push({ kind: "run", sql, values: this.values }); return { meta: { changes: 1 } }; }
      };
    }
  };
}
function req(path, body, extra = {}) {
  return new Request("https://portal.example" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://portal.example", ...extra },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}
const envFor = (DB) => ({ DB, DIOTP_API_KEY: "test-key-never-real" });

test("registration OTP refuses requests without a same-origin browser Origin", async () => {
  const DB = mockDb();
  const request = new Request("https://portal.example/api/register/otp/send", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mobile: "9876543210" })
  });
  const response = await sendRegistrationOtp(request, envFor(DB));
  assert.equal(response.status, 403);
  assert.equal(DB.calls.length, 0);
});

test("registration OTP rejects a foreign Origin", async () => {
  const response = await sendRegistrationOtp(
    req("/api/register/otp/send", { mobile: "9876543210" }, { Origin: "https://attacker.example" }),
    envFor(mockDb())
  );
  assert.equal(response.status, 403);
});

test("registration OTP rejects an oversized JSON body before database access", async () => {
  const DB = mockDb();
  const response = await sendRegistrationOtp(req("/api/register/otp/send", "{" + " ".repeat(17000) + "}"), envFor(DB));
  assert.equal(response.status, 400);
  assert.equal(DB.calls.length, 0);
});

test("registration OTP rejects an invalid mobile number", async () => {
  const DB = mockDb();
  const response = await sendRegistrationOtp(req("/api/register/otp/send", { mobile: "12345" }), envFor(DB));
  assert.equal(response.status, 400);
  assert.equal(DB.calls.length, 0);
});

test("registration OTP send stores only provider request metadata and returns a challenge", async () => {
  const DB = mockDb();
  const originalFetch = globalThis.fetch;
  let sentBody, sentHeaders;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api-diotp.diorbit.com/v1/otp/send");
    sentBody = JSON.parse(options.body);
    sentHeaders = options.headers;
    return Response.json({ request_id: "provider-request-123" }, { status: 200 });
  };
  try {
    const response = await sendRegistrationOtp(req("/api/register/otp/send", { mobile: "9876543210" }), envFor(DB));
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.ok, true);
    assert.match(data.challenge_id, /^[a-f0-9]{64}$/);
    assert.equal(sentBody.to, "9876543210");
    assert.equal(sentBody.digits, 6);
    assert.equal(sentHeaders.Authorization, "Bearer test-key-never-real");
    const insert = DB.calls.find(x => x.sql.includes("INSERT INTO registration_otp_challenges"));
    assert.ok(insert);
    assert.equal(insert.values.length, 4);
    assert.ok(!insert.values.includes(data.challenge_id));
    assert.ok(!JSON.stringify(insert.values).includes("OTP"));
  } finally { globalThis.fetch = originalFetch; }
});

test("registration OTP verification sends typed code only to DiOTP and marks challenge verified", async () => {
  const challenge = { id: "local-challenge", provider_request_id: "provider-request-123", status: "pending", attempts: 0 };
  const DB = mockDb({ challenge });
  const originalFetch = globalThis.fetch;
  let verifyBody;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api-diotp.diorbit.com/v1/otp/verify");
    verifyBody = JSON.parse(options.body);
    return Response.json({ verified: true }, { status: 200 });
  };
  try {
    const response = await verifyRegistrationOtp(req("/api/register/otp/verify", { challenge_id: "a".repeat(64), code: "123456" }), envFor(DB));
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.verified, true);
    assert.deepEqual(verifyBody, { request_id: "provider-request-123", code: "123456" });
    assert.ok(DB.calls.some(x => x.sql.includes("SET status='verified'")));
  } finally { globalThis.fetch = originalFetch; }
});
