/**
 * Eko PAN Lite integration boundary.
 *
 * The published product contract describes POST /tools/kyc/pan-lite and its
 * payload, but does not include the EPS request-signing/authentication wire
 * protocol. Do not guess headers or send unsigned requests. Live calls remain
 * disabled until the official SDK/auth flow and production authorization are
 * verified and configured.
 */
const REQUIRED = [
  "EKO_EPS_DEVELOPER_KEY",
  "EKO_EPS_ACCESS_KEY",
  "EKO_EPS_INITIATOR_ID",
  "EKO_EPS_PRODUCTION_ENABLED"
];

export function getEkoPanLiteReadiness(env = {}) {
  const missing = REQUIRED.filter((key) =>
    typeof env[key] !== "string" || env[key].trim() === ""
  );
  const explicitlyEnabled = env.EKO_EPS_PRODUCTION_ENABLED === "true";
  return {
    provider: "eko-pan-lite",
    readyForTechnicalReview: missing.length === 0,
    integrationEnabled: false,
    productionRequested: explicitlyEnabled,
    missing,
    note: "Live verification is disabled until the official EPS SDK/authentication flow, production access, and permitted use are reviewed. This API verifies a supplied PAN; it does not retrieve PAN from Aadhaar."
  };
}

/**
 * Fail-closed placeholder. Replace only after implementing and testing the
 * official EPS SDK/authentication contract for the Cloudflare Worker runtime.
 */
export async function verifyPanWithEko(_env, _input) {
  return {
    status: 503,
    body: {
      error: "Eko PAN Verification अभी configure नहीं है।",
      code: "EKO_PAN_LITE_NOT_CONFIGURED"
    }
  };
}
