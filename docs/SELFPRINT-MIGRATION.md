# SelfPrint Source Migration Plan

This document records how the uploaded SelfPrint PHP source is being used as a feature reference for PrintPortalIndia. It is not a license or approval to copy its credentials, customer records, private API integrations, or insecure implementation.

## Target project

- Repository: hemantmeena001997-bot/PrintPortalIndia
- Development branch: setup/modular-foundation
- Runtime: Cloudflare Workers + D1 + static frontend
- Architecture rule: modular services, least privilege, prepared SQL, server-side secrets, explicit authorization, audit trail, and fail-closed integrations.

## Source audit findings

The uploaded archive contains a large PHP application with user/admin pages, MySQL schema and service modules. Feature families identified include:

- Identity/document services: Aadhaar, PAN, Voter ID, driving licence, ration card, passport and certificates.
- Banking and status utilities: passbook/bank/NPCI-related pages and status checks.
- State and welfare services: Rajasthan Jan Aadhaar, MP Samagra, farmer/PM-Kisan and e-Shram.
- Business services: GST and Udyam/MSME.
- Operations: customer/admin accounts, wallet ledger, service pricing, applications, complaints, reports and partner-like workflows.

The source contains legacy/security concerns (including embedded credentials, unsafe transport/configuration patterns, SQL/session risks and personal-data-bearing backups). These must not be copied into the new portal. Do not import the source database or customer uploads.

## Important PAN lookup finding

The source file `admin/apiadaa_mob_pan_find.php` implements a mobile-number OTP flow against a third-party API endpoint. It sends OTP to a 10-digit mobile number and then calls a verify-and-fetch action. It does **not** accept a 12-digit Aadhaar number as the lookup input. The source's `Aadhaar_To_Pan_find` service label is therefore not proof of an Aadhaar-number-to-PAN API.

PrintPortalIndia must not advertise this as a working Aadhaar-to-PAN lookup. The current `src/lib/pan-lookup.js` integration is fail-closed: it returns provider-not-configured unless a verified provider endpoint and secret are configured. Keep it that way until the provider's legal authority, data source, consent flow, security controls, terms, and test environment are independently verified. Never fabricate a PAN result or scrape private government databases.

## Migration mapping

| SelfPrint capability | PrintPortalIndia implementation direction |
|---|---|
| Service catalogue | Official-government/provider links grouped by category and state |
| User/admin panels | Existing Worker-backed authentication and role checks |
| Wallet and history | D1 ledger with immutable entries; no top-up until payment integration is verified |
| Service fees | Admin-controlled catalogue; Admin portal service fee remains ₹0 |
| Applications/status | Add only for services with a lawful, verified provider workflow |
| Complaints/support | Existing customer complaint API and dashboard |
| Partner/distributor/retailer | Existing role-scoped partner module and audit log |
| PAN lookup | Official self-service guidance by default; API only after provider verification and explicit customer consent |
| SMS/mobile verification | Keep registration gated until the configured SMS provider is tested; do not buy credits without owner approval |

## Non-negotiable product rules

1. Free-first: no paid API or SMS credit purchase without the owner's explicit approval.
2. Admin account: all portal service charges are ₹0; external government/provider charges, SMS costs and physical print/material costs remain separate and clearly disclosed.
3. Do not store Aadhaar numbers, PAN numbers, OTPs, identity PDFs or source-archive customer records in the portal.
4. Send customers to official provider pages for identity verification and original document retrieval.
5. No unofficial/private database lookup, OTP bypass, fabricated document, or claim of government affiliation.
6. Keep production deployment controlled from `setup/modular-foundation`; do not deploy during migration/audit work without an explicitly approved deployment step.

## Completion criteria

- Service pages and links are checked and clearly labelled as official external destinations.
- Admin/customer permissions and fee policy are tested.
- All API integrations are documented, authorized, secret-managed, HTTPS-only and tested without real customer identity data.
- Tests and security checks pass before any production deployment.
