# Aadhaar-to-PAN provider requirements

## Required flow

1. The customer signs in to their own PrintPortalIndia account.
2. The customer explicitly consents to the stated Aadhaar authentication purpose.
3. A UIDAI-authorized Aadhaar authentication ecosystem participant (or other provider with documented legal authority for this exact use) performs Aadhaar holder OTP authentication. The portal must never collect, log, or persist the Aadhaar OTP.
4. Only a successful, short-lived, server-verified authentication result bound to the current customer session and exact lookup request may authorize the next step.
5. A separately authorized PAN data provider returns only the PAN belonging to the authenticated Aadhaar holder. The portal must not offer arbitrary Aadhaar/PAN search, bulk search, enumeration, or third-party lookups.
6. The result is shown once to the authenticated customer. Do not persist Aadhaar, PAN, OTP, provider response bodies, or raw identity documents. Audit only customer ID, timestamp, and coarse outcome.

## Provider onboarding gates

Before implementation, obtain and verify:
- Provider legal name, contract, credentials, and written permission for Aadhaar authentication for this specific purpose.
- Provider's UIDAI ecosystem role/authorization and applicable permitted purpose.
- PAN source ownership/licensing and written permission to return PAN results for authenticated data subjects.
- Exact API documentation, OTP challenge/verification semantics, signed response verification, expiry, replay protection, rate limits, error behavior, and data retention policy.
- Security and privacy review, including consent notice, purpose limitation, deletion, breach handling, and audit controls.

A generic SMS OTP sent to the user's portal mobile number is not Aadhaar OTP authentication. A login session and a consent checkbox are not proof of Aadhaar ownership.

## Provider adapter contract

Do not guess a vendor API. Implement an adapter only after the selected provider's current API documentation and authorization are reviewed. The adapter must:
- use HTTPS only, reject redirects, apply short timeouts and strict response-size limits;
- keep API keys in Worker secrets, never in browser code;
- bind each challenge to customer ID, session, purpose, and a random single-use challenge;
- enforce expiry, attempt limits, replay protection, and idempotency;
- verify provider response authenticity according to the provider's documented signing method;
- never log or store Aadhaar/OTP/PAN values;
- fail closed on missing configuration, malformed responses, timeouts, or provider errors.

## Supplied source archive

The supplied `selfprint.zip` is not an authorized data license by itself. Before any personal-record dataset can be imported, verify provenance, rights to process and disclose the data, permitted purpose, and safeguards. Until then, do not ingest the records or expose a search endpoint over them.
