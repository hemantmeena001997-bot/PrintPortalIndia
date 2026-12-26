import test from "node:test";
import assert from "node:assert/strict";
import { lookupPanByAadhaar } from "../src/lib/pan-lookup.js";

test("rejects malformed Aadhaar input", async () => {
  for (const value of ["12345", "123456789012", "123456789013", "abcdefghijk2"]) {
    const result = await lookupPanByAadhaar({}, value, "customer-1");
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_AADHAAR");
  }
});

test("fails closed because Aadhaar OTP verification is not integrated", async () => {
  const result = await lookupPanByAadhaar({
    PAN_PROVIDER_URL: "https://provider.example/lookup",
    PAN_PROVIDER_API_KEY: "test-key",
    PAN_PROVIDER_NO_OTP_AUTHORIZED: "true"
  }, "234567890125", "customer-1");
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "AADHAAR_OTP_PROVIDER_NOT_CONFIGURED");
});

test("never sends Aadhaar to a PAN provider before holder OTP verification exists", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not call"); };
  try {
    const result = await lookupPanByAadhaar({
      PAN_PROVIDER_URL: "https://provider.example/lookup",
      PAN_PROVIDER_API_KEY: "test-key",
      PAN_PROVIDER_NO_OTP_AUTHORIZED: "true"
    }, "234567890125", "customer-1");
    assert.equal(result.status, 503);
    assert.equal(result.body.code, "AADHAAR_OTP_PROVIDER_NOT_CONFIGURED");
    assert.equal(called, false);
  } finally { globalThis.fetch = originalFetch; }
});
