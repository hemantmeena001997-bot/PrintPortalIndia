import test from "node:test";
import assert from "node:assert/strict";
import { lookupPanByAadhaar } from "../src/lib/pan-lookup.js";

test("rejects invalid Aadhaar input", async () => {
  const result = await lookupPanByAadhaar({}, "12345");
  assert.equal(result.status, 400);
});

test("fails closed when no authorized provider is configured", async () => {
  const result = await lookupPanByAadhaar({}, "123456789012");
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "PAN_PROVIDER_NOT_CONFIGURED");
});
