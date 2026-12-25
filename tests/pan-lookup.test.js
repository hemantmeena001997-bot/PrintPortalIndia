import test from "node:test";
import assert from "node:assert/strict";
import { lookupPanByAadhaar } from "../src/lib/pan-lookup.js";

test("rejects invalid Aadhaar input", async () => {
  const result = await lookupPanByAadhaar({}, "12345");
  assert.equal(result.status, 400);
});

test("fails closed when no authorized no-OTP provider is configured", async () => {
  const result = await lookupPanByAadhaar({}, "123456789012");
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "PAN_NO_OTP_PROVIDER_NOT_AUTHORIZED");
});

test("does not call provider without explicit no-OTP authorization", async () => {
  const result = await lookupPanByAadhaar({
    PAN_PROVIDER_URL: "https://provider.example/lookup",
    PAN_PROVIDER_API_KEY: "test-key"
  }, "123456789012", "customer-1");
  assert.equal(result.status, 503);
});
