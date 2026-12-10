# MarqClean AI — initial technical audit and delivery plan

**Repository:** `mbuyiselon39/MarqClean-AI`  
**Reviewed branch:** `main` at `0fd5c623ba792d23079f650ae5959aa9962af23e`  
**Audit status:** Initial source-level audit; full interactive browser QA remains outstanding.  
**Product constraint:** Preserve the browser-first/local-processing model unless a later, explicitly approved requirement justifies a server-side capability.

## 1. Executive assessment

MarqClean AI already contains a meaningful set of spreadsheet and data-processing capabilities. It should be extended in place, not replaced. The repository is a React 19, TypeScript, Vite and Tailwind application deployed as a static Cloudflare Pages site. Its declared runtime dependencies include SheetJS, ExcelJS, Papa Parse, PDF.js, DuckDB-WASM, Zod and browser-side utilities. No conventional application server, database service, authentication provider or external integration client is declared in the inspected application package.

The current product is best described as a browser-local data preparation and comparison suite with several specialised workspaces. It is not yet a persistent, multi-user business-process automation system.

## 2. Existing capability inventory

| Area | Existing implementation observed | Initial assessment |
|---|---|---|
| Application shell and navigation | `App.tsx`, `WorkspaceShell.tsx`, lazy-loaded workspaces and route handling | Implemented; interactive regression coverage still needed |
| Data cleaning | Homepage CSV/XLSX cleaner, header aliases, field normalisation, lead/contact cleanup and downloadable outputs | Implemented for its current supported workflow; not yet a general configurable rules engine |
| File ingestion | `engine.ts` supports Excel, CSV/text, PDF and Word extraction paths; SmartDropzone inspects supported uploads | Implemented with format-specific limits; generic workbook extraction reads the first worksheet |
| Workbook operations | Smart Sheet Manager, workbook utilities and Excel exports | Implemented as a specialised workbook tool |
| Field mapping | Platform field catalogue and header-based auto-detection in `engine.ts` | Implemented; users can confirm mappings in the reconciliation UI |
| Record comparison | Exact key indexing, field normalisation, Levenshtein-based partial similarity and row-level status reporting | Partially implemented; matching is key-based and one-to-one in practice |
| Reconciliation reporting | XLSX workbook with summary, detail, exception and data-quality sheets | Implemented for the current reconciliation result model |
| Bank and mailing workflows | Dedicated Bank Ledger and Data Verification modules; mailing verification and workbook output | Existing specialised workflows; require independent test coverage |
| Data modelling | `data-model.ts` validates declared one-to-one/one-to-many relationships and computes fixed aggregates | Implemented as a bounded data-modelling utility, not a full analytical database |
| Workflow automation | `automation.ts` contains Excel automation learning material; reconciliation has a predefined macro library | Not a saved, repeatable workflow execution engine |
| Dashboard/history | Reconciliation navigation includes a dashboard and recent execution state | Current history is in component state and is not a durable cross-session audit store |
| Documents and approvals | Document validation-related landing pages and specialised checks exist | No controlled document register, version lifecycle or multi-stage approval engine confirmed |
| Integrations and scheduling | No connected-system integration or scheduler found in the inspected package/application architecture | Not implemented; credentials and external access must not be assumed |
| Security and privacy | Browser-local processing is a documented design principle; file-size limits and client-side workers exist | Privacy-oriented architecture; formal security/POPIA assessment and access-control design remain outstanding |

## 3. Critical findings and risks

### P0 — Reconciliation correctness

The current `runReconciliation` implementation had two correctness defects:

1. The duplicate-target scan incremented `summary.duplicates` before `summary` was initialised. A target file containing duplicate keys could therefore throw at runtime.
2. When all target rows for a key had already been consumed, the matcher fell back to the first target row and could reuse it for another source record. That can create a false match.

The P0 patch moves summary initialisation before duplicate scanning, prevents target-row reuse, retains duplicate rows as unmatched exceptions and reports missing reconciliation keys. It also adds input guards for empty field mappings and invalid column indexes. Focused regression tests are being added to the quality workflow.

### P0 — Financial and matching scope

The current engine is not yet a financial-grade reconciliation engine for all cases in the master brief. It does not implement configurable composite keys, one-to-many or many-to-many allocation, date/amount tolerance rules, or decimal-safe transaction arithmetic. Fuzzy similarity is a review signal and must never be upgraded to a confirmed financial match automatically.

### P0 — Data import fidelity

The shared `extractToTable` Excel path currently reads the first worksheet. Multi-worksheet handling exists in the dedicated Smart Sheet Manager but is not a universal multi-sheet import contract. Leading-zero identifiers and original cell formatting need dedicated fixtures before any new normalisation is applied to source values.

### P0 — Persistence and audit

The current application is static and browser-first. Component state and browser-local processing do not provide durable shared histories, user attribution, cross-device workflow templates, approvals or team-level audit trails. Those capabilities require an explicitly selected persistence and identity architecture; they must not be simulated with demo data or described as cross-device functionality.

## 4. Requirements coverage snapshot

| Master requirement group | Current status | Next action |
|---|---|---|
| REQ-001–004: audit and preservation | In progress | Complete module-by-module interactive inventory and regression baseline |
| REQ-005: Excel/CSV processing | Partially implemented | Multi-sheet import contract, column mapping, large-file fixtures and type/identifier fidelity |
| REQ-006–008: cleansing and transparency | Partially implemented | Reusable rule definitions, before/after change ledger, reversible proposals and downloadable issue log |
| REQ-009–015: smart reconciliation | Partially implemented | Stabilise one-to-one matching first; then add composite keys, explicit cardinality and safe tolerances |
| REQ-016–020: reusable workflows | Not implemented as a durable runner | Design versioned local workflow templates first; document browser-only persistence limits |
| REQ-021–025: dashboards/reporting | Partially implemented | Base metrics on actual run records and add consistent CSV/PDF outputs |
| REQ-026–029: document intelligence | Not confirmed | Separate document register and version lifecycle design |
| REQ-030–033: operational management | Not implemented as a shared system | Requires identity, persistence, ownership and approval model |
| REQ-034–037: no-code builder | Not implemented | Defer until processing steps have stable contracts and tests |
| REQ-038–041: integrations/scheduling | Not implemented | Require authorised connectors, secrets management, scheduler and monitoring |
| REQ-042–046: privacy, security and audit | Partially implemented | Formal threat model, retention/deletion controls and traceable run/change records |
| REQ-047–050: performance/testing/deployment | Partially implemented | Establish measured dataset targets, functional tests, staging and rollback evidence |

## 5. Delivery sequence

1. **P0 audit and correctness:** fix reconciliation defects; add focused regression tests; inventory all current routes, modules and controls; establish representative fixtures.
2. **P0 core data processing:** define a common import contract, preserve original values, add configurable deterministic cleaning rules and a row/field change ledger.
3. **P0 reconciliation:** add validated mapping, explicit matching cardinality, composite-key support and decimal-safe amount/date tolerances. Fuzzy matches remain review-only.
4. **P0 security and audit:** document local versus remote processing, data retention boundaries and approval safeguards. No automatic payment execution.
5. **P1 workflow templates and reporting:** add repeatable, versioned workflow definitions and reports grounded in actual execution results.
6. **P1 performance and UX:** benchmark representative files, move CPU-heavy tasks to workers where appropriate and maintain accessible progress/cancellation.
7. **P2 document and operational controls:** build only after a persistence and identity decision.
8. **P3 integrations and scheduling:** implement only after authorised providers, secrets, access scopes and failure handling are defined.

## 6. Test and deployment baseline

The repository's existing GitHub Actions quality gate runs `npm ci`, TypeScript checking, a Vite production build, route/SEO/asset smoke checks and a Cloudflare Pages asset-size guard. The initial workflow does not run a dedicated unit-test suite for reconciliation algorithms. This change adds a focused Node-based regression test for duplicate-key and missing-key cases without introducing a new runtime dependency.

The production hostname is configured as `https://marqcleanai.vertexsg.co.za/`. A green repository workflow is necessary but is not, by itself, proof that the latest production assets have propagated or that every user workflow works in a real browser.

## 7. Outstanding audit work

- Exercise every route and visible control in a browser, including upload, reset, cancel, mapping, processing and export paths.
- Build fixtures for XLS, XLSX multi-sheet workbooks, CSV encodings, blank/malformed rows, leading-zero identifiers, duplicate keys and large files.
- Inspect all specialised Bank Ledger, mailing, client-funds and document-validation algorithms independently.
- Confirm browser storage use, retention and deletion behavior from the complete UI implementation.
- Establish measurable performance targets and a staging/rollback procedure with the hosting configuration.

**Status rule:** This document records an initial source audit and a staged plan. It does not claim that the full acceptance criteria in the master requirements have been completed.
