# MarqClean AI — SaaS readiness assessment

**Repository:** `mbuyiselon39/MarqClean-AI`  
**Reviewed branch:** `main`  
**Assessment date:** 21 December 2026  
**Scope:** Source-level review of the repository and a public-page availability check. This is not a full interactive browser, penetration, legal, or payment-provider audit.

## Status update: 22 December 2026

The assessment below describes the application as it was on 21 December. The gaps it
lists have since been worked through in a rebuild. [Operations](operations.md)
covers what the owner still has to configure.

| Area | Now in the code | Still open |
|---|---|---|
| Public site | New design system, plans, solutions, templates, health check, savings calculator | Production walkthrough after deployment |
| Accounts and tenancy | Sign-up, sign-in, verification, reset, teams and roles, server-enforced organisation isolation (D1) | MFA; a D1 database must be bound in production |
| Payments | PayFast subscriptions and one-off purchases, verified notifications, renewal, cancellation and grace handling, manual activation | Sandbox and live testing with real credentials; no Yoco integration |
| Plan limits | Saved runs, reports, trackers, records, projects and members checked by the API | Row limits and advanced rules in the free screens are browser-only |
| Cleaning | Column rules, duplicate keys, preview, summary sheet | Reads the first worksheet only; no per-cell approve or revert log |
| Reconciliation | Tolerance and date window in cents; repeated references are never matched automatically | Composite keys and one-to-many allocation |
| Reporting and trackers | Saved reports with Excel export and print to PDF, trackers, client portal, forms | Reminders and scheduling |
| Work and sales | Projects, tasks, time, clients, deals, tickets, invoices, enquiry pipeline, admin portal | |
| Templates | Eight generated workbooks with formulas; optional paid templates | No templates are priced yet |
| Email | Transactional email through Resend, with an outbox log | Sending domain and key |
| Security and legal | Same-origin checks, rate limits, hashed sessions, audit log, updated legal pages | Independent security test, legal and POPIA review, monitoring |
| AI and integrations | None | Not built |

## Executive assessment

MarqClean AI is an established browser-first data operations application, not a blank website. The correct approach is to extend the existing React 19, TypeScript, Vite and Tailwind application. Its existing CSV/Excel/PDF ingestion, data-quality checks, reconciliation, workbook exports, specialised finance and mailing workflows, and Excel learning content are valuable assets and should be preserved.

The current repository is a static client-side application configured for Cloudflare Pages. Its documented core workflow processes supported files in the browser. The inspected package and source tree do not show a conventional application API, customer identity service, relational database, object-storage integration, payment gateway, subscription ledger, or server-side administration service. Therefore the present product should not be marketed as a multi-tenant subscription SaaS with durable cross-device workspaces until those services are implemented and verified.

## Evidence and findings

| Component | Verified current condition | Gap against the supplied brief | Priority |
|---|---|---|---|
| Public website | Public production hostname resolves and returns the MarqClean AI page title. The web inspection did not expose readable page content. | Full interactive production walkthrough remains outstanding. | P1 |
| Frontend and hosting | React 19, TypeScript, Vite 7, Tailwind 4; Cloudflare Pages SPA fallback; production hostname is consistently configured. | Confirm Cloudflare Pages build settings and production deployment status after each main push. | P1 |
| Data ingestion | Browser-side CSV, XLS/XLSX and PDF workflows; Smart Dropzone has a 100 MB client-side limit. | Universal multi-sheet import, import fidelity fixtures and large-file performance validation remain incomplete. | P0 |
| Data cleaning | Existing cleaner and toolbox workflows provide normalisation, validation and exports. | A common configurable rule engine, explicit proposed-change ledger, approval/revert controls and exception export need to be unified. | P0 |
| Reconciliation | Deterministic key-indexed matching, field comparison, duplicate and quality reporting, and multi-sheet XLSX output exist. | Composite keys, explicit cardinality, safe tolerance matching and decimal-safe financial matching remain outstanding. Ambiguous duplicate keys must never be automatically paired. | P0 |
| Reporting | Reconciliation workbooks and chart/report utilities exist. | Saved reporting templates, PDF report workflow and natural-language reporting grounded in verified calculations need further implementation. | P1 |
| Trackers and workflows | Some specialised modules and macro/learning libraries exist. | Durable task, invoice, payment, deadline and action trackers with ownership, permissions and reminders are not established as shared server-side records. | P2 |
| Templates | Workbook utilities and learning resources exist. | A storefront, payment-gated delivery and a verified catalogue of finished downloadable products are not established. | P2 |
| Authentication and accounts | No customer registration, login, verification or password-reset service was found in the inspected application architecture. | Identity, sessions, recovery and optional MFA require a trusted authentication design. | P0 before paid accounts |
| Tenant isolation | The current browser-local architecture has no server-side organisation or membership boundary. | Server-enforced tenant ownership and role-based authorisation are prerequisites for shared customer workspaces. | P0 before shared accounts |
| Payments and subscriptions | No PayFast/Yoco integration, verified webhook endpoint, subscription ledger or billing portal was found in the inspected repository. | Provider selection, signed server-side notifications, idempotency, renewal/failure/cancellation handling and plan enforcement are outstanding. | P0 before monetisation |
| Administration and sales | No server-backed admin analytics or enquiry pipeline was found in the inspected architecture. | Secure admin roles, customer/support management, configurable plans and sales pipeline need a persistence layer. | P1 |
| AI | Deterministic browser-side processing is present; no external AI service integration was identified in the inspected package. | Add AI only as an optional explanation layer; never delegate financial calculations or reconciliation decisions to an LLM. | P2 |
| Security and privacy | Browser-first processing limits routine file transfer to an application backend; file-size checks and client-side processing are present. | Threat model, dependency review, upload-content safeguards, formal retention/deletion controls and POPIA review remain outstanding. | P0 |
| SEO and discovery | Canonical metadata, JSON-LD, Open Graph/Twitter metadata, robots, sitemap, manifest and local fonts are present. | Validate rendered metadata and indexing in production; avoid unsupported claims about compliance or product availability. | P1 |
| Quality and deployment | GitHub Actions checks install, typecheck, build, reconciliation regression tests, route/SEO smoke checks and Cloudflare asset-size limits. | Add browser end-to-end journeys and deployment/rollback verification. A green build alone is not proof of production functionality. | P0 |

## Important reconciliation correctness rule

A duplicated reconciliation key is ambiguous, even if one side contains only one row. Automatically pairing a row against a duplicated key can create a false financial or operational match. The current implementation therefore withholds automatic matching for any key repeated on either side and leaves all affected rows visible as unmatched exceptions. Unique keys continue to match normally. Fuzzy similarity remains a review signal, not proof of a financial match.

## Recommended architecture and guardrails

1. **Preserve the existing browser-first engine.** Keep file parsing, cleaning, comparison and report generation local where practical. This is a meaningful privacy and operating-cost advantage.
2. **Add a thin server-side SaaS control plane only when needed.** It should own identity, organisations, memberships, roles, plan entitlements, billing state, enquiry records and audit events. Never trust client-side role or plan flags.
3. **Evaluate Cloudflare-native persistence before introducing a separate platform.** Cloudflare Workers can provide authenticated API boundaries and D1 can hold relational SaaS metadata. R2 should be introduced only for features that genuinely require retained files, with explicit retention and deletion policies. Queue/background processing should be added only when measured jobs exceed practical browser execution.
4. **Keep customer files out of remote storage by default.** If a future feature requires upload to a server or AI provider, make the transfer explicit, explain the purpose and retention, and obtain appropriate authorisation.
5. **Separate deterministic business logic from AI.** Amount calculations, duplicate detection, reconciliation, entitlements and billing state must be deterministic and testable. AI may explain results or suggest rules for human approval.
6. **Treat payment confirmation as a server event.** Browser redirects are not proof of payment. Webhook signatures, replay protection, idempotency and reconciliation of provider events are mandatory.
7. **Do not invent live product availability.** A template, integration, AI feature, compliance control or paid plan should be displayed as available only after its complete workflow is implemented and tested.

## Prioritised implementation backlog

### Phase A — audit and correctness foundation

- Preserve the existing application and document verified capability boundaries.
- Harden reconciliation against ambiguous duplicate keys and expand regression coverage.
- Define file-import fidelity fixtures: multi-sheet XLSX, leading-zero identifiers, malformed CSV, mixed dates, blanks, duplicate keys and large files.
- Establish browser end-to-end smoke tests and a production rollback procedure.

### Phase B — revenue-ready processing MVP

- Deliver a consistent Data Cleaning workflow with configurable rules, preview, approval and change log.
- Extend Reconciliation with composite keys and explicitly configured one-to-one / one-to-many semantics; never infer allocation.
- Add measured usage limits and a customer-facing processing history with clear browser-local versus persisted status.
- Complete the account, tenant, database and payment architecture before building paid customer accounts.

### Phase C — SaaS control plane and monetisation

- Implement identity, organisation membership, server-side authorisation and tenant isolation.
- Implement configurable plans and usage entitlements.
- Select and integrate a South African payment provider after checking current recurring-billing and webhook capabilities.
- Add billing history, receipts, cancellation, failed-payment handling and secure administration.

### Phase D — additional products

- Reporting templates and exports based on actual data.
- Trackers with owners, statuses, due dates and activity history.
- A template catalogue with real files, formulas, previews, instructions and secure delivery.
- Automation enquiry intake and a sales pipeline.

### Phase E — advanced functionality and launch

- Optional AI explanations with privacy controls and human approval.
- Scheduled/background processing and authorised integrations.
- Security testing, POPIA/legal review, backups, monitoring, customer documentation and production acceptance testing.

## Current delivery record

- **Verified locally:** typecheck of the site and API, 37 unit and API tests, the reconciliation regression script, the release checks, 30 browser journeys against Pages Functions with a local D1 database, and 5 journeys with no database. All browser testing used headless Chromium.
- **Not verified:** real PayFast transactions, real email delivery, large-file performance, other browsers and physical devices, and the production site with a database bound.
- **Not claimed:** security certification, legal compliance, AI features or third-party integrations.
