import test from "node:test";
import assert from "node:assert/strict";
import { getEkoPanLiteReadiness, verifyPanWithEko } from "../src/lib/eko-pan-lite.js";

test("Eko PAN Lite remains disabled without credentials", () => {
  const result = getEkoPanLiteReadiness({});
  assert.equal(result.provider, "eko-pan-lite");
  assert.equal(result.readyForTechnicalReview, false);
  assert.equal(result.integrationEnabled, false);
});

test("credentials alone never enable an unreviewed integration", () => {
  const result = getEkoPanLiteReadiness({
    EKO_EPS_DEVELOPER_KEY: "test-developer-key",
    EKO_EPS_ACCESS_KEY: "test-access-key",
    EKO_EPS_INITIATOR_ID: "9999999999",
    EKO_EPS_PRODUCTION_ENABLED: "true"
  });
  assert.equal(result.readyForTechnicalReview, true);
  assert.equal(result.integrationEnabled, false);
  assert.equal(JSON.stringify(result).includes("test-access-key"), false);
});

test("live verification fails closed until official SDK/auth flow is implemented", async () => {
  const result = await verifyPanWithEko({
    EKO_EPS_DEVELOPER_KEY: "test",
    EKO_EPS_ACCESS_KEY: "test",
    EKO_EPS_INITIATOR_ID: "9999999999",
    EKO_EPS_PRODUCTION_ENABLED: "true"
  }, { pan_number: "ABCDE1234F", name: "Test User", dob: "1990-01-01" });
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "EKO_PAN_LITE_NOT_CONFIGURED");
});
