import test from "node:test";
import assert from "node:assert/strict";
import { getPanProviderReadiness } from "../src/lib/pan-provider.js";

test("provider is not ready when no approved configuration exists", () => {
  const result = getPanProviderReadiness({});
  assert.equal(result.readyForTechnicalReview, false);
  assert.equal(result.integrationEnabled, false);
  assert.ok(result.missing.includes("PAN_PROVIDER_API_KEY"));
});

test("provider configuration is only marked ready for technical review with all required fields and HTTPS", () => {
  const result = getPanProviderReadiness({
    PAN_PROVIDER_ID: "approved-vendor",
    PAN_PROVIDER_API_URL: "https://api.example.test/v1",
    PAN_PROVIDER_API_KEY: "test-secret",
    PAN_PROVIDER_AUTHORIZATION_REFERENCE: "contract-reference",
    PAN_PROVIDER_DOCS_VERSION: "2026-01"
  });
  assert.equal(result.readyForTechnicalReview, true);
  assert.equal(result.integrationEnabled, false);
  assert.equal(JSON.stringify(result).includes("test-secret"), false);
});

test("rejects non-HTTPS provider endpoints", () => {
  const result = getPanProviderReadiness({
    PAN_PROVIDER_ID: "approved-vendor",
    PAN_PROVIDER_API_URL: "http://api.example.test/v1",
    PAN_PROVIDER_API_KEY: "test-secret",
    PAN_PROVIDER_AUTHORIZATION_REFERENCE: "contract-reference",
    PAN_PROVIDER_DOCS_VERSION: "2026-01"
  });
  assert.equal(result.readyForTechnicalReview, false);
  assert.equal(result.integrationEnabled, false);
  assert.ok(result.missing.some((item) => item.includes("must be HTTPS")));
});
