# Eko EPS PAN Lite integration

## Purpose and scope

Eko EPS PAN Lite is a read-only verification API. It accepts a supplied PAN,
holder name, and date of birth, then returns name/DOB match flags, PAN status,
and Aadhaar-PAN seeding status. It does **not** discover or return a PAN from an
Aadhaar number. Keep it separate from the portal's Aadhaar-to-PAN lookup flow.

Published endpoint: `POST /tools/kyc/pan-lite`

UAT base URL supplied in the documentation:
`https://staging.eko.in/ekoapi/v3`

Published input:
- `initiator_id`: registered EPS API-user mobile number
- `client_ref_id`: optional unique 10–20 character reference
- `pan_number`: supplied 10-character PAN
- `name`: holder name to match
- `dob`: date in `YYYY-MM-DD` format

Published successful response fields include `name_match`, `dob_match`,
`pan_status`, `status`, and `aadhaar_seeding_status`. The response `name`
is the submitted name, not the registered PAN-record name.

Published pricing: ₹1.20 plus GST per successful call; failed calls are free.
Confirm current pricing and production terms with Eko before launch.

## Integration status

The code contains a fail-closed integration boundary at
`src/lib/eko-pan-lite.js`. It deliberately does not make network calls yet.
The supplied page documents use of the official `@ekoindia/eps-sdk` and
credentials, but does not specify the underlying request-signing protocol.
Do not invent EPS headers, signatures, or a direct unsigned REST request.

Before enabling implementation:
1. Obtain Eko developer approval, production access, and written permission
   for the portal's intended PAN verification use.
2. Obtain current official SDK/authentication documentation and confirm that
   the SDK works in the Cloudflare Workers runtime, or obtain Eko's supported
   server-to-server integration instructions.
3. Configure credentials only as Cloudflare Worker secrets:
   `EKO_EPS_DEVELOPER_KEY`, `EKO_EPS_ACCESS_KEY`, and
   `EKO_EPS_INITIATOR_ID`. Never put them in browser code or Git.
4. Implement strict PAN/name/DOB validation, per-user authorization, rate
   limits, idempotency/reference IDs, timeouts, response-schema validation,
   and privacy-preserving audit outcomes. Do not log PAN, name, DOB, keys, or
   raw provider responses.
5. Verify provider charges and failure/refund semantics in UAT before
   production release. Admin portal fee may remain zero, but Eko's external
   provider charge still applies unless the portal owner pays it.
6. Keep the feature hidden/disabled until the above checks and tests pass.

## User experience after approval

The verification form will require the user to provide their PAN, name, and
DOB. Display only the validation result and documented match/status fields.
Never represent a PAN verification response as an Aadhaar-to-PAN retrieval.

## Security

The current `verifyPanWithEko` function returns
`EKO_PAN_LITE_NOT_CONFIGURED` (HTTP 503) by design. Credentials or a
configuration flag alone do not enable it. Live calls require a reviewed
implementation and explicit code change.
