/**
 * Readiness-only configuration gate for a future approved PAN provider.
 * This module deliberately performs no network requests and never returns
 * secret values. A real adapter must be implemented against reviewed vendor
 * documentation and written authorization for this exact use case.
 */
const REQUIRED_PROVIDER_SETTINGS = [
  "PAN_PROVIDER_ID",
  "PAN_PROVIDER_API_URL",
  "PAN_PROVIDER_API_KEY",
  "PAN_PROVIDER_AUTHORIZATION_REFERENCE",
  "PAN_PROVIDER_DOCS_VERSION"
];

export function getPanProviderReadiness(env = {}) {
  const missing = REQUIRED_PROVIDER_SETTINGS.filter((name) =>
    typeof env[name] !== "string" || env[name].trim().length === 0
  );

  let endpointValid = false;
  if (typeof env.PAN_PROVIDER_API_URL === "string") {
    try {
      const endpoint = new URL(env.PAN_PROVIDER_API_URL);
      endpointValid = endpoint.protocol === "https:" && !endpoint.username && !endpoint.password;
    } catch {
      endpointValid = false;
    }
  }

  if (!endpointValid && !missing.includes("PAN_PROVIDER_API_URL")) {
    missing.push("PAN_PROVIDER_API_URL (must be HTTPS without embedded credentials)");
  }

  return {
    readyForTechnicalReview: missing.length === 0,
    integrationEnabled: false,
    missing,
    note: "Configuration readiness does not establish legal authorization. Live lookup remains disabled until authorization, Aadhaar-holder verification, provider documentation, and a reviewed adapter are implemented."
  };
}
