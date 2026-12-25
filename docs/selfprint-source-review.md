# SelfPrint source archive review

## Scope

Reviewed the uploaded `selfprint.zip` archive as the source reference for PrintPortalIndia. The archive contains a PHP/MySQL application with approximately 449 PHP files and a MySQL dump named `bestprin_print2.sql` containing 71 table definitions.

This is a static inventory only. No archive PHP code, database rows, API credentials, or customer records have been deployed or copied into the production Worker.

## Functional areas identified in the archive

- Customer login, registration, profile and account pages.
- Admin dashboard, user management, service queues and manual-review lists.
- Wallet, wallet history, pricing and commission-related pages.
- PAN-related service and application workflows.
- Aadhaar document/PVC and application workflows.
- Voter, driving-licence, ration-card, vehicle and passport workflows.
- Farmer, Jan Aadhaar, GST, MSME and other certificate/document workflows.
- Mobile/recharge and payment-related integrations.

The archive includes files with names suggesting Aadhaar-to-PAN/PAN lookup and identity-data retrieval. File names do not establish that these integrations are authorized, accurate, or safe to operate.

## Security findings and import restrictions

- The SQL dump includes identity-related tables and must be treated as sensitive. Do not import its existing rows into production.
- Configuration and API-related PHP files require secret-handling review. Never copy embedded credentials into Git, frontend assets, logs, or a deployed bundle.
- Third-party API integrations must not be enabled until ownership, provider authorization, terms, data-processing permissions, and test credentials are verified.
- Do not reproduce endpoints that disclose Aadhaar/PAN or other personal data without an authorized provider flow and the required customer consent/verification.
- Do not import generated identity documents, sample customer records, payment secrets, error logs, or vendor-specific proxy code.
- Rebuild each retained workflow using server-side validation, authenticated sessions, role checks, audit logging, rate limits, and minimum data retention.

## Mapping to the current PrintPortalIndia architecture

The existing `setup/modular-foundation` application already uses Cloudflare Workers, D1, static frontend assets, a controlled deployment workflow, secure Admin bootstrap, partner management, customer wallet/order/complaint APIs, and an Admin wallet overview.

The current design also intentionally keeps customer registration disabled until a real SMS OTP provider is selected and tested. Admin portal service fees are designed to remain zero; external provider, government, SMS and physical-printing costs must be displayed separately.

Recommended migration mapping:

| Archive capability | PrintPortalIndia implementation path |
| --- | --- |
| Admin dashboard and user/service queues | Extend authenticated Admin dashboard and add audited queue APIs |
| Wallet and pricing | Use D1 ledger/catalog; retain zero Admin portal fees and disclose external costs |
| PAN service navigation | Keep official-provider guidance; enable any lookup only through a verified authorized provider |
| Aadhaar/PVC/document print workflows | Use customer-authorized official document retrieval; avoid storing Aadhaar numbers or OTPs |
| Voter, DL, ration, vehicle and passport | Add official portal links and clearly scoped assisted-print requests |
| Rajasthan/Jan Aadhaar and farmer services | Add verified official Rajasthan service links and workflow guidance |
| Recharge/payment integrations | Rebuild only after provider, webhook signature, refund and reconciliation review |

## Next implementation sequence

1. Keep the source branch isolated from `main`.
2. Reconcile the existing service catalogue and Admin UI against the archive's verified service inventory.
3. Add safe service cards and clear fee disclosures for missing official services.
4. Add Admin-managed service enable/disable and pricing metadata with Admin portal fees fixed at zero.
5. Select and test an SMS OTP provider before enabling public registration.
6. Add any third-party transaction or identity provider only after explicit authorization and sandbox verification.
7. Run syntax checks, unit tests and deployment validation before any production deployment.

## Status

Branch: `source/selfprint-integration`

No production deployment has been triggered. The archive is being used as a reference, not as an automatic full-code import.
