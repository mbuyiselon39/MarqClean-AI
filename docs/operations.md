# Operating MarqClean AI

How to deploy, configure and look after the production site.

## How it is deployed

| Piece | Where it runs |
|---|---|
| Website | Cloudflare Pages project `marqcleanai`, which builds `main` |
| API | Pages Functions (`functions/api/[[path]].ts`, code in `server/`) on `/api/*` |
| Database | Cloudflare D1, bound to the project as `DB` |
| Email | [Resend](https://resend.com) |
| Card payments | [PayFast](https://developers.payfast.co.za) |

Build settings: command `npm run build`, output directory `dist`, Node 22.12 or later.

There is no `wrangler.toml` in the repository root on purpose. Bindings and variables
are set in the Cloudflare dashboard.

## Without any configuration

The site works as soon as it is deployed: the cleaning, reconciliation and
conversion tools, health check, calculator, templates and learning pages all run.
Accounts, saving, billing and the admin portal stay hidden, and enquiry forms open
the visitor's email app instead of saving to the database.

## 1. Switch on accounts (D1)

Create the database and apply the schema from a checkout of the repository:

```bash
npm ci
npx wrangler login
npx wrangler d1 create marqclean            # prints the database_id
cp config/wrangler.local.toml config/wrangler.production.toml
# In the copy, set database_name = "marqclean" and database_id to the printed ID.
npx wrangler d1 migrations apply marqclean --remote --config config/wrangler.production.toml
```

Then in the Cloudflare dashboard open **Workers & Pages → marqcleanai → Settings →
Bindings → Add → D1 database**, use the variable name `DB`, pick `marqclean`, and
redeploy. The binding only takes effect on a new deployment.

Run the `migrations apply` command again whenever a new file appears in
`migrations/`. Do it before the code that needs it is deployed.

Cloudflare keeps separate bindings and variables for **Production** and **Preview**.
To try accounts on a pull request preview before it goes live, create a second
database (for example `marqclean-preview`), apply the migrations to it and bind it
as `DB` for Preview only. Do not point previews at the production database.

## 2. Variables and secrets

Set these under **Settings → Variables and secrets** (encrypt the secrets), then redeploy.

| Name | Needed for | Value |
|---|---|---|
| `APP_URL` | Links in email and PayFast | `https://marqcleanai.vertexsg.co.za` |
| `ADMIN_SETUP_TOKEN` | Creating the first administrator | A long random string, 16 characters or more |
| `RESEND_API_KEY` | Email | From Resend |
| `EMAIL_FROM` | Email | A sender on a domain verified in Resend, for example `MarqClean AI <no-reply@vertexsg.co.za>` |
| `SUPPORT_EMAIL` | Optional | Where support and sales notices go. Defaults to `support@vertexstreamtechnologies.com` |
| `PAYFAST_MERCHANT_ID` | Payments | From PayFast |
| `PAYFAST_MERCHANT_KEY` | Payments | From PayFast |
| `PAYFAST_PASSPHRASE` | Payments | Must match the passphrase saved in your PayFast settings |
| `PAYFAST_MODE` | Payments | `live` for real charges. Anything else uses the sandbox |

**Never set these in production.** They exist for local testing:
`PAYFAST_SKIP_REMOTE_CHECKS`, `PREVIEW_COOKIES`, `DEV_EXPOSE_LINKS`. The admin
portal warns if any of them is on.

## 3. Email

Set up email **before** you invite customers to sign up. Password reset depends on
it, and there is no way for an administrator to reset a password.

Without email, sign-up and sign-in still work, team invitations can be copied and
shared by hand, and the reset page says that email is not set up.

## 4. First administrator

1. Set `ADMIN_SETUP_TOKEN` and redeploy.
2. Create a normal account on the site and sign in.
3. Open `/admin`, enter the token and claim access.
4. Remove `ADMIN_SETUP_TOKEN` and redeploy. Claiming is disabled without it.

## 5. PayFast

Start in the sandbox:

1. Enable recurring billing on the PayFast account and save a passphrase.
2. Set the four `PAYFAST_` variables with `PAYFAST_MODE` left empty.
3. Subscribe to a plan with a test account, then check that the plan changes on
   **Billing** and that the payment appears under **Admin → Billing**.
4. Cancel the subscription and check that access continues to the end of the period.
5. Buy a priced template, if you sell any.

The notification URL (`/api/billing/payfast/itn`) is sent with each checkout, so nothing
has to be configured for it in PayFast. Changing plans starts a new monthly period at
the new price; unused days on the old plan are not credited. When the sandbox run is
clean, switch to live credentials, set `PAYFAST_MODE=live` and repeat with a real card.

## 6. Routine work

- **Overdue renewals.** There is no scheduled job. An account is marked past due
  when it is next used, or when you press **Run billing checks** in the admin
  portal. Run it weekly. Renewals get 3 days of grace.
- **EFT and offline payments.** Set a plan by hand under **Admin → Workspaces**.
  This is blocked while a PayFast subscription is active.
- **Enquiries and support.** Work them from the admin portal.
- **Plan requests.** While card payments are off, and for Enterprise, people ask for
  a plan at `/contact`. Each one appears in the sales pipeline as
  `Plan request: <plan>`. Reply, agree payment, ask them to create an account, then
  set the plan under **Admin → Workspaces**.
- **Legal pages.** `src/content/legal.ts`. Have an adviser review them, and update
  them whenever you add a processor, an analytics tool or advertising.
- **Prices and limits.** `shared/plans.ts` drives the pricing page, the dashboard
  and server enforcement.

## 7. After each deployment

- `https://marqcleanai.vertexsg.co.za/api/health` should report
  `database`, `email` and `payments` as you expect.
- Open the home page, run **Try sample data** in the data cleaner and sign in.

## Rollback and backups

- **Website and API:** Cloudflare Pages → Deployments → choose the last good
  production deployment → **Rollback**. This does not undo database migrations.
- **Database:** D1 Time Travel restores to any minute in the last 30 days on Workers
  Paid (7 days on Free):
  `npx wrangler d1 time-travel restore marqclean --timestamp=<unix time>`.
  It overwrites the database, so note the current bookmark first with
  `npx wrangler d1 time-travel info marqclean`.

## What the server does not enforce

These limits are applied in the browser only, so treat them as packaging rather
than security:

- row limits inside the free cleaning and reconciliation screens;
- the advanced matching and cleaning rules on Business and above.

Saved runs, reports, trackers, records, projects and team size are checked by the
API.

## Run the whole thing locally

```bash
npm ci
npm run build
npx wrangler d1 migrations apply marqclean-local --local \
  --config config/wrangler.local.toml --persist-to .wrangler/state
npx wrangler pages dev dist --d1 DB=marqclean-local --persist-to .wrangler/state \
  --compatibility-date=2026-12-01 \
  --binding DEV_EXPOSE_LINKS=1 ADMIN_SETUP_TOKEN=local-admin-setup-token
```

With `DEV_EXPOSE_LINKS`, verification and reset links appear on screen instead of
being emailed.
