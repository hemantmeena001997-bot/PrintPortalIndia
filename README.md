# PrintPortalIndia

Free-first, privacy-first digital print services portal.

Development branch: `setup/modular-foundation`.

The portal will guide users to official government services. It will not collect Aadhaar OTPs, store Aadhaar/PAN numbers, fabricate PAN documents, or claim access to private government databases. Original e-PAN PDFs must be retrieved by the PAN holder through the relevant official provider workflow.

## Secure Admin bootstrap

The first Admin is created through the one-time `/api/admin/bootstrap` endpoint. It is disabled unless the Worker secret `ADMIN_BOOTSTRAP_TOKEN` is configured, and it becomes permanently unavailable after one Admin account exists. The setup token must be a randomly generated value with at least 32 characters and must never be placed in frontend source code. The Admin chooses their mobile number and a password of at least 12 characters in the setup form. A partial unique database index prevents more than one Admin account.

Apply migrations in order, including `migrations/0004_single_admin.sql`, before deploying the matching Worker code.

Customer registration remains disabled until a real SMS OTP provider is selected, configured and tested. No paid SMS credits or provider account should be purchased without the owner's explicit approval.

## Aadhaar-to-PAN lookup gate

Aadhaar-to-PAN lookup is fail-closed until an authorized Aadhaar authentication/OTP provider and a legally authorized PAN data provider are integrated and tested. A normal portal login, checkbox consent, or mobile SMS OTP is not proof that the person controls the Aadhaar number. The Worker must not send Aadhaar to any PAN provider before holder verification succeeds. The old `PAN_PROVIDER_NO_OTP_AUTHORIZED` flag is intentionally ignored. Do not import or query personal records from the supplied source archive until its origin, license, authorization, and permitted purpose have been verified. See `docs/AADHAAR-PAN-PROVIDER-REQUIREMENTS.md`.

## Controlled deployment

Production deployment runs only from `setup/modular-foundation` when a commit message includes `[deploy-printportalindia]`. GitHub Actions validates the source and tests before Wrangler deploys the `printportalindia` Worker. Deployment credentials are stored only as repository Actions secrets (`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`).
