# PrintPortalIndia

A focused, privacy-first portal for one requested service: Aadhaar-to-PAN lookup.

Development branch: `setup/modular-foundation` (do not develop on `main`).

## Scope

- Keep only Aadhaar-to-PAN lookup in the active service catalogue.
- Do not add unrelated government services, wallet, recharge, printing, or other service cards.
- Admin portal service fee remains zero.
- The live frontend is served from `public/`; `public/index.html` is the single-service interface.

## Aadhaar-to-PAN safety gate

Lookup remains fail-closed until both an authorized Aadhaar-holder authentication provider and a legally authorized PAN data provider are integrated and reviewed. A portal login, checkbox consent, or SMS OTP sent to the portal's own mobile number is not proof of Aadhaar ownership. Never import or query personal records from the supplied source archive until its provenance, license, authorization, and permitted purpose have been independently verified. Do not collect or store Aadhaar OTPs, Aadhaar numbers, or PAN numbers. See `docs/AADHAAR-PAN-PROVIDER-REQUIREMENTS.md`.

The portal must not expose arbitrary third-party, bulk, or enumeration lookups. Any future lookup must be bound to the authenticated Aadhaar holder and a verified, short-lived provider response.

## Admin and deployment

The one-time Admin bootstrap requires the `ADMIN_BOOTSTRAP_TOKEN` Worker secret and becomes unavailable after the first Admin exists. Apply database migrations in order, including `migrations/0010_single_aadhaar_pan_service.sql`, before deploying matching Worker code.

Production deployment runs only from `setup/modular-foundation` when a commit message includes `[deploy-printportalindia]`. GitHub Actions validates source and tests before Wrangler deploys. Deployment credentials remain in repository Actions secrets.
