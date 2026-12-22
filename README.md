# MarqClean AI

> **Clean data. Clear decisions.**

Spreadsheet cleaning, bank and ledger reconciliation, reporting and light business
admin for South African small businesses, accountants and operations teams. A
[Vertex Stream Technologies](https://www.vertexsg.co.za) product.

**Live:** <https://marqcleanai.vertexsg.co.za/>

## What is in the product

**Free, in the browser, no account**

- Data cleaner: column rules, duplicates, contact and lead cleanup, format
  conversion, Excel formula helpers and a bank reconciliation tab.
- Data Toolbox, Excel automation tools and reconciliation hub.
- Data health check, savings calculator, Excel templates.
- Excel for Data Analysis course and Excel Academy.

**With an account** (needs the database, see [operations](docs/operations.md))

- Saved run history and reports, trackers, client portal and public forms.
- Projects, tasks, time, companies, contacts, deals, tickets and invoices.
- Teams with roles, plan limits and PayFast subscriptions.
- Support desk, sales pipeline and an administrator portal.

Until the database is bound the site runs without accounts: sign-in is hidden and
calls to action lead to the free tools.

## Data handling

Files are read and processed in the browser. They are not uploaded.

If a signed-in user chooses to save a run, the server stores the file name, size,
row and column counts and a result summary. A summary can include column names and,
for reconciliations, up to 200 exception lines with references and amounts. Records
typed into the workspace are stored on the server. See the Privacy Policy on the
site.

Passwords are stretched in the browser (PBKDF2) and only a salted hash of the
derived key is stored.

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, Inter and lucide icons. SheetJS, Papa
Parse and PDF.js for files. Cloudflare Pages, Pages Functions and D1. PayFast for
payments and Resend for email.

## Development

Needs Node.js 22.19 or later (CI uses 24) and npm.

```bash
npm ci
npm run dev        # the website only; API calls need the local setup below
```

The full site with accounts, using a local database, is described under
[Run the whole thing locally](docs/operations.md#run-the-whole-thing-locally).

## Checks

```bash
npm run typecheck              # site and API
npm test                       # API, plan limits, templates and reconciliation
npm run build
node scripts/check-site.mjs    # host, deployment files, design rules, size limits
npm run test:e2e               # browser journeys, with and without a database
```

The browser journeys need Chromium: run `npx playwright-core install chromium`, or
point `CHROMIUM_PATH` at an installed one.

## Layout

```text
App.tsx, main.tsx, seo.ts   entry points, routes and page metadata
src/ui, src/site            shared components and the marketing shell
src/features                cleaner, reconciliation, health check, calculator, tools
src/pages                   marketing, sign-in, workspace and admin pages
src/content                 legal text, solution and search landing pages
src/legacy                  earlier tools and learning content still in use
shared/                     plans, record types and logic used by site and API
server/, functions/         the API
migrations/                 database schema
public/                     redirects, sitemap, robots and icons
tests/                      unit, API and browser tests
archive/                    unused code kept for reference
```

## Deployment

Cloudflare Pages builds `main`. Configuration, payments, email, backups and
rollback are covered in [docs/operations.md](docs/operations.md).
