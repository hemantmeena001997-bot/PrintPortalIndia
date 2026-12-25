import test from "node:test";
import assert from "node:assert/strict";
import { lookupPanByAadhaar } from "../src/lib/pan-lookup.js";

test("rejects invalid Aadhaar input", async () => {
  const result = await lookupPanByAadhaar({}, "12345", "customer-1");
  assert.equal(result.status, 400);
  assert.equal(result.body.code, "INVALID_AADHAAR");
});

test("fails closed unless no-OTP use is explicitly authorized", async () => {
  const result = await lookupPanByAadhaar({
    PAN_PROVIDER_URL: "https://provider.example/lookup",
    PAN_PROVIDER_API_KEY: "test-key"
  }, "123456789012", "customer-1");
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "PAN_NO_OTP_PROVIDER_NOT_AUTHORIZED");
});

test("does not call provider when no-OTP authorization is absent", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not call"); };
  try {
    const result = await lookupPanByAadhaar({
      PAN_PROVIDER_URL: "https://provider.example/lookup",
      PAN_PROVIDER_API_KEY: "test-key"
    }, "123456789012", "customer-1");
    assert.equal(result.status, 503);
    assert.equal(called, false);
  } finally { globalThis.fetch = originalFetch; }
});
