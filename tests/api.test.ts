import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { deriveAuthKey } from "../shared/kdf";
import { md5 } from "../server/md5";
import { apiSignature, checkoutFields, isPayfastIp, itnSignatureValid, phpEncode } from "../server/payfast";
import { BASE, createApp } from "./client";

const PAYFAST = { PAYFAST_MERCHANT_ID: "10000100", PAYFAST_MERCHANT_KEY: "46f0cd694581a", PAYFAST_PASSPHRASE: "jt7NOE43FZPn", PAYFAST_MODE: "sandbox", PAYFAST_SKIP_REMOTE_CHECKS: "1" };

/** Build an ITN body the way PayFast does: ordered fields plus signature. */
function itnBody(fields: [string, string][], passphrase = PAYFAST.PAYFAST_PASSPHRASE) {
  const base = fields.map(([k, v]) => `${k}=${phpEncode(v)}`).join("&");
  const signature = createHash("md5").update(`${base}&passphrase=${phpEncode(passphrase)}`).digest("hex");
  return `${base}&signature=${signature}`;
}

const itn = (c: ReturnType<ReturnType<typeof createApp>["client"]>, body: string) =>
  c.call("POST", "/api/billing/payfast/itn", body, { "content-type": "application/x-www-form-urlencoded", origin: "" });

describe("payfast primitives", () => {
  it("md5 matches node", () => {
    for (const s of ["", "abc", "R 1 234,50 é€ ".repeat(20), "x".repeat(64)]) expect(md5(s)).toBe(createHash("md5").update(s).digest("hex"));
  });
  it("encodes like PHP urlencode", () => {
    expect(phpEncode("a b+c!'()*~-_.&=é")).toBe("a+b%2Bc%21%27%28%29%2A%7E-_.%26%3D%C3%A9");
  });
  it("signs checkout fields in PayFast order and skips blanks", () => {
    const fields = checkoutFields(PAYFAST, { amount: "199.00", item_name: "Plan", name_last: "", m_payment_id: "x", return_url: "https://a/b?c=1" });
    expect(Object.keys(fields)).toEqual(["merchant_id", "merchant_key", "return_url", "m_payment_id", "amount", "item_name", "signature"]);
    const base = "merchant_id=10000100&merchant_key=46f0cd694581a&return_url=https%3A%2F%2Fa%2Fb%3Fc%3D1&m_payment_id=x&amount=199.00&item_name=Plan&passphrase=jt7NOE43FZPn";
    expect(fields.signature).toBe(createHash("md5").update(base).digest("hex"));
  });
  it("verifies ITN signatures including blank fields", () => {
    const body = itnBody([["m_payment_id", "1"], ["custom_str1", ""], ["amount_gross", "5.00"]]);
    expect(itnSignatureValid([...new URLSearchParams(body)] as [string, string][], PAYFAST.PAYFAST_PASSPHRASE)).toBe(true);
    expect(itnSignatureValid([...new URLSearchParams(body.replace("5.00", "6.00"))] as [string, string][], PAYFAST.PAYFAST_PASSPHRASE)).toBe(false);
  });
  it("signs API requests over sorted keys", () => {
    expect(apiSignature({ version: "v1", "merchant-id": "1", timestamp: "t" }, "p")).toBe(createHash("md5").update("merchant-id=1&passphrase=p&timestamp=t&version=v1").digest("hex"));
  });
  it("recognises PayFast source ranges", () => {
    expect(isPayfastIp("41.74.179.200")).toBe(true);
    expect(isPayfastIp("144.126.193.139")).toBe(true);
    expect(isPayfastIp("8.8.8.8")).toBe(false);
  });
});

describe("accounts", () => {
  it("signs up, signs out and back in, and rejects bad passwords", async () => {
    const app = createApp();
    const user = await app.signUp("owner@example.com", "Owner One");
    expect(user.me.user.email).toBe("owner@example.com");
    expect(user.me.plan).toBe("free");
    expect(user.me.role).toBe("owner");
    await user.call("POST", "/api/auth/logout", {});
    expect((await user.call("GET", "/api/auth/me")).data.user).toBeNull();
    const c = app.client();
    const bad = await c.call("POST", "/api/auth/login", { email: "owner@example.com", key: await deriveAuthKey("wrong password!", "owner@example.com", 1000) });
    expect(bad.status).toBe(401);
    const good = await c.call("POST", "/api/auth/login", { email: "OWNER@example.com", key: user.key });
    expect(good.status).toBe(200);
    await app.settle();
    const outbox = app.d1.raw.prepare("SELECT template, status FROM email_outbox ORDER BY created_at").all();
    expect(outbox.map((r) => r.template)).toEqual(expect.arrayContaining(["welcome", "verification"]));
    expect(outbox.every((r) => r.status === "not_configured")).toBe(true);
  });

  it("verifies email and resets the password with single-use links", async () => {
    const app = createApp();
    const user = await app.signUp("v@example.com");
    const token = new URL(user.devLink).searchParams.get("token");
    expect((await user.call("POST", "/api/auth/verify", { token })).status).toBe(200);
    expect((await user.call("GET", "/api/auth/me")).data.user.emailVerified).toBe(true);
    expect((await user.call("POST", "/api/auth/verify", { token })).status).toBe(400);
    const forgot = await app.client().call("POST", "/api/auth/forgot", { email: "v@example.com" });
    const reset = new URL(forgot.data.devLink).searchParams.get("token");
    expect((await app.client().call("POST", "/api/auth/reset/check", { token: reset })).data.email).toBe("v@example.com");
    const newKey = await deriveAuthKey("a brand new password", "v@example.com", 1000);
    expect((await app.client().call("POST", "/api/auth/reset", { token: reset, key: newKey })).status).toBe(200);
    // Old session is revoked, new password works.
    expect((await user.call("GET", "/api/auth/me")).data.user).toBeNull();
    expect((await app.client().call("POST", "/api/auth/login", { email: "v@example.com", key: newKey })).status).toBe(200);
    const unknown = await app.client().call("POST", "/api/auth/forgot", { email: "nobody@example.com" });
    expect(unknown.status).toBe(200);
    expect(unknown.data.devLink).toBeUndefined();
  });

  it("blocks cross-origin writes and rate limits sign-in attempts", async () => {
    const app = createApp();
    await app.signUp("r@example.com");
    const c = app.client("10.9.9.9");
    const cross = await c.call("POST", "/api/auth/login", { email: "r@example.com", key: "0".repeat(64) }, { origin: "https://evil.example" });
    expect(cross.status).toBe(403);
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await c.call("POST", "/api/auth/login", { email: "r@example.com", key: "0".repeat(64) })).status;
    expect(last).toBe(429);
  });

  it("deletes an account and its workspace", async () => {
    const app = createApp();
    const user = await app.signUp("gone@example.com");
    await user.call("POST", "/api/records/company", { name: "X" });
    const res = await user.call("POST", "/api/account/delete", { key: user.key, confirm: "DELETE" });
    expect(res.status).toBe(200);
    for (const table of ["users", "organisations", "records", "memberships", "sessions"]) {
      expect(app.d1.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()!.n).toBe(0);
    }
  });

  it("answers clearly when the database is not bound", async () => {
    const app = createApp({ DB: undefined });
    const me = await app.client().call("GET", "/api/auth/me");
    expect(me.data).toEqual({ user: null, config: { email: false, payments: null, backend: false } });
    expect((await app.client().call("POST", "/api/auth/login", { email: "a@b.co", key: "0".repeat(64) })).status).toBe(503);
    const tpl = await app.client().call("GET", "/api/templates/payment-tracking/download");
    expect(tpl.status).toBe(200);
  });
});

describe("workspace", () => {
  it("validates records, derives fields and enforces the Free plan limits", async () => {
    const app = createApp();
    const user = await app.signUp("w@example.com");
    expect((await user.call("POST", "/api/records/project", {})).status).toBe(400);
    const company = (await user.call("POST", "/api/records/company", { name: "Acme", email: "A@Acme.co" })).data.item;
    expect(company.data.email).toBe("a@acme.co");
    const project = (await user.call("POST", "/api/records/project", { name: "One", company_id: company.id })).data.item;
    await user.call("POST", "/api/records/project", { name: "Two" });
    const third = await user.call("POST", "/api/records/project", { name: "Three" });
    expect(third.status).toBe(402);
    expect(third.data.code).toBe("upgrade_required");
    const task = (await user.call("POST", "/api/records/task", { title: "Do it", project_id: project.id })).data.item;
    expect(task.data.status).toBe("todo");
    expect((await user.call("POST", "/api/records/task", { title: "Bad", project_id: "rec_nope" })).status).toBe(400);
    const invoice = (await user.call("POST", "/api/records/invoice", { number: "1", company_id: company.id, issue_date: "2026-12-01", tax_rate: 15, items: [{ description: "a", quantity: 2, unitPrice: 100 }] })).data.item;
    expect(invoice.data.total).toBe(230);
    const ticket = (await user.call("POST", "/api/records/ticket", { subject: "Help", priority: "urgent" })).data.item;
    expect(ticket.data.due_date).toBe(new Date().toISOString().slice(0, 10));
    const patched = (await user.call("PATCH", `/api/records/ticket/${ticket.id}`, { status: "resolved" })).data.item;
    expect(patched.data).toMatchObject({ status: "resolved", subject: "Help" });
    expect((await user.call("POST", "/api/records/form", { name: "F" })).status).toBe(402);
    await user.call("DELETE", `/api/records/project/${project.id}`);
    expect((await user.call("GET", "/api/records/task")).data.items).toHaveLength(0);
    const insights = (await user.call("GET", "/api/insights")).data;
    expect(insights.invoices[0]).toMatchObject({ currency: "ZAR" });
  });

  it("keeps workspaces separate and roles enforced", async () => {
    const app = createApp();
    const a = await app.signUp("a@example.com");
    const b = await app.signUp("b@example.com");
    const company = (await a.call("POST", "/api/records/company", { name: "Private" })).data.item;
    expect((await b.call("GET", `/api/records/company/${company.id}`)).status).toBe(404);
    expect((await b.call("PATCH", `/api/records/company/${company.id}`, { name: "x" })).status).toBe(404);
    expect((await b.call("GET", "/api/records/company")).data.items).toHaveLength(0);
    expect((await b.call("GET", "/api/admin/overview")).status).toBe(403);
  });

  it("loads and clears sample data, and enforces run limits", async () => {
    const app = createApp();
    const user = await app.signUp("s@example.com");
    expect((await user.call("POST", "/api/sample-data", {})).status).toBe(201);
    expect((await user.call("GET", "/api/records/project")).data.items.length).toBe(2);
    expect((await user.call("GET", "/api/trackers")).data.items[0].rows).toBe(3);
    // Sample projects do not count against the plan.
    expect((await user.call("POST", "/api/records/project", { name: "Mine" })).status).toBe(201);
    await user.call("DELETE", "/api/sample-data");
    expect((await user.call("GET", "/api/records/project")).data.items.length).toBe(1);

    const file = { name: "a.csv", size: 10, kind: "csv", rows: 501, columns: 3 };
    const tooBig = await user.call("POST", "/api/runs", { tool: "cleaning", name: "n", file, summary: {} });
    expect(tooBig.status).toBe(402);
    const ok = await user.call("POST", "/api/runs", { tool: "cleaning", name: "n", file: { ...file, rows: 100 }, summary: { metrics: [["Rows", 100]] } });
    expect(ok.status).toBe(201);
    const recon = await user.call("POST", "/api/runs", {
      tool: "reconciliation", name: "Recon", file: { ...file, rows: 10 }, targetFile: { ...file, name: "b.csv", rows: 9 }, summary: {},
      reconciliation: { keyField: "Ref", matched: 8, mismatched: 1, missingInTarget: 1, missingInSource: 0, duplicates: 0 },
    });
    expect(recon.status).toBe(201);
    expect((await user.call("GET", "/api/files")).data.items).toHaveLength(3);
    expect((await user.call("GET", "/api/reports")).data.items.length).toBe(2);
    expect((await user.call("GET", "/api/insights")).data.reconciliation).toMatchObject({ matched: 8, exceptions: 2 });
  });

  it("does not count demo data against plan limits, and demo data cannot be faked", async () => {
    const app = createApp();
    const user = await app.signUp("demo@example.com");
    await user.call("POST", "/api/sample-data", {});
    expect((await user.call("GET", "/api/auth/me")).data.usage).toMatchObject({ trackers: 0, reports: 0, projects: 0 });
    // Free allows one tracker and three saved reports on top of the demo data.
    expect((await user.call("POST", "/api/trackers", { name: "Mine", columns: ["a"], templateKey: "sample" })).status).toBe(201);
    expect((await user.call("POST", "/api/trackers", { name: "Second", columns: ["a"], templateKey: "sample" })).status).toBe(402);
    const run = { tool: "cleaning", name: "n", file: { name: "a.csv", size: 10, kind: "csv", rows: 5, columns: 1 }, summary: { sample: true } };
    for (let i = 0; i < 3; i++) expect((await user.call("POST", "/api/runs", run)).status).toBe(201);
    expect((await user.call("POST", "/api/runs", run)).status).toBe(402);
    // Removing demo data keeps everything the customer made.
    await user.call("DELETE", "/api/sample-data");
    expect((await user.call("GET", "/api/trackers")).data.items.map((t: { name: string }) => t.name)).toEqual(["Mine"]);
    expect((await user.call("GET", "/api/reports")).data.items).toHaveLength(3);
  });

  it("manages trackers", async () => {
    const app = createApp();
    const user = await app.signUp("t@example.com");
    const id = (await user.call("POST", "/api/trackers", { name: "Payments", columns: ["Ref", "Amount"] })).data.id;
    const rows = (await user.call("POST", `/api/trackers/${id}/rows`, { rows: [["1", "10"], ["2"]] })).data.ids;
    await user.call("PATCH", `/api/trackers/${id}/rows/${rows[1]}`, { values: ["2", "20", "extra"] });
    await user.call("DELETE", `/api/trackers/${id}/rows/${rows[0]}`);
    const tracker = (await user.call("GET", `/api/trackers/${id}`)).data;
    expect(tracker.rows.map((r: { values: string[] }) => r.values)).toEqual([["2", "20"]]);
    expect((await user.call("POST", "/api/trackers", { name: "Second", columns: ["a"] })).status).toBe(402);
  });
});

describe("billing", () => {
  it("activates, renews and cancels a subscription from verified notifications", async () => {
    const app = createApp(PAYFAST);
    const user = await app.signUp("pay@example.com", "Pat Payer");
    const checkout = (await user.call("POST", "/api/billing/checkout", { plan: "business" })).data;
    expect(checkout.action).toBe("https://sandbox.payfast.co.za/eng/process");
    expect(checkout.fields).toMatchObject({ amount: "599.00", recurring_amount: "599.00", subscription_type: "1", frequency: "3", cycles: "0", name_first: "Pat" });
    expect(checkout.fields.notify_url).toBe(`${BASE}/api/billing/payfast/itn`);
    const ref = checkout.fields.m_payment_id;
    const fields = (id: string, amount = "599.00", status = "COMPLETE"): [string, string][] => [
      ["m_payment_id", ref], ["pf_payment_id", id], ["payment_status", status], ["item_name", "MarqClean AI Business"], ["amount_gross", amount],
      ["custom_str1", "subscription"], ["merchant_id", PAYFAST.PAYFAST_MERCHANT_ID], ["token", "tok-123"],
    ];
    const hook = app.client("9.9.9.9");
    expect((await itn(hook, itnBody(fields("p1", "1.00")))).status).toBe(400);
    expect((await itn(hook, itnBody(fields("p1"), "wrong-passphrase"))).status).toBe(400);
    expect((await user.call("GET", "/api/auth/me")).data.plan).toBe("free");
    expect((await itn(hook, itnBody(fields("p1")))).status).toBe(200);
    expect((await itn(hook, itnBody(fields("p1")))).status).toBe(200);
    let me = (await user.call("GET", "/api/auth/me")).data;
    expect(me.plan).toBe("business");
    const firstEnd = me.subscription.periodEnd;
    expect((await itn(hook, itnBody(fields("p2")))).status).toBe(200);
    me = (await user.call("GET", "/api/auth/me")).data;
    expect(me.subscription.periodEnd).toBeGreaterThan(firstEnd);
    const billing = (await user.call("GET", "/api/billing")).data;
    expect(billing.invoices).toHaveLength(2);
    expect(billing.invoices[0].number).toMatch(/^MQ-\d{4}-000002$/);
    expect((await itn(hook, itnBody(fields("p3", "0.00", "CANCELLED")))).status).toBe(200);
    me = (await user.call("GET", "/api/auth/me")).data;
    expect(me.subscription.status).toBe("cancelled");
    expect(me.plan).toBe("business"); // paid period still running
    await app.settle();
    const templates = app.d1.raw.prepare("SELECT template FROM email_outbox").all().map((r) => r.template);
    expect(templates).toEqual(expect.arrayContaining(["payment_confirmation", "renewal", "cancellation"]));
  });

  it("marks unpaid renewals past due once", async () => {
    const app = createApp(PAYFAST);
    const user = await app.signUp("late@example.com");
    const ref = (await user.call("POST", "/api/billing/checkout", { plan: "starter" })).data.fields.m_payment_id;
    await itn(app.client(), itnBody([["m_payment_id", ref], ["pf_payment_id", "a"], ["payment_status", "COMPLETE"], ["amount_gross", "199.00"], ["merchant_id", PAYFAST.PAYFAST_MERCHANT_ID], ["token", "t"]]));
    app.d1.raw.prepare("UPDATE subscriptions SET current_period_end = ?").run(Date.now() - 4 * 86400_000);
    expect((await user.call("GET", "/api/auth/me")).data.plan).toBe("free");
    await user.call("GET", "/api/auth/me");
    await app.settle();
    expect(app.d1.raw.prepare("SELECT COUNT(*) AS n FROM email_outbox WHERE template = 'payment_failed'").get()!.n).toBe(1);
  });

  it("refuses checkout when payments are not configured", async () => {
    const app = createApp();
    const user = await app.signUp("np@example.com");
    expect((await user.call("POST", "/api/billing/checkout", { plan: "starter" })).status).toBe(503);
  });
});

describe("admin, enquiries and sharing", () => {
  const enquiry = {
    businessName: "Biz", industry: "Retail", contactPerson: "Jo Soap", email: "jo@biz.co", automationType: "Reconciliation", currentProcess: "Manual", businessProblem: "Slow",
    workload: "10h/week", desiredOutcome: "Faster", budgetRange: "Not sure yet", timeline: "Within 1 month",
  };

  it("takes plan requests into the same pipeline", async () => {
    const app = createApp({ ADMIN_SETUP_TOKEN: "a-long-setup-token-123" });
    const request = { plan: "starter", contactPerson: "Jo Soap", businessName: "Biz", email: "jo@biz.co", message: "" };
    const visitor = app.client();
    expect((await visitor.call("POST", "/api/enquiries/plan", request)).status).toBe(201);
    expect((await visitor.call("POST", "/api/enquiries/plan", { ...request, plan: "free" })).status).toBe(400);
    expect((await visitor.call("POST", "/api/enquiries/plan", { ...request, contactPerson: "" })).status).toBe(400);
    expect((await visitor.call("POST", "/api/enquiries/plan", { ...request, website: "spam" })).status).toBe(201);
    const admin = await app.signUp("boss@example.com");
    await admin.call("POST", "/api/admin/claim", { token: "a-long-setup-token-123" });
    const list = (await admin.call("GET", "/api/admin/enquiries")).data.items;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ automation_type: "Plan request: Starter", budget_range: "R199 a month", stage: "new", email: "jo@biz.co" });
    const templates = app.d1.raw.prepare("SELECT template FROM email_outbox").all().map((r) => r.template);
    expect(templates).toEqual(expect.arrayContaining(["plan_request_received", "plan_request_notification"]));
  });

  it("claims admin with the setup token and runs the pipeline", async () => {
    const app = createApp({ ADMIN_SETUP_TOKEN: "a-long-setup-token-123" });
    expect((await app.client().call("POST", "/api/enquiries", enquiry)).status).toBe(201);
    expect((await app.client().call("POST", "/api/enquiries", { ...enquiry, website: "spam" })).status).toBe(201);
    const admin = await app.signUp("boss@example.com");
    expect((await admin.call("POST", "/api/admin/claim", { token: "nope" })).status).toBe(403);
    expect((await admin.call("POST", "/api/admin/claim", { token: "a-long-setup-token-123" })).status).toBe(200);
    const list = (await admin.call("GET", "/api/admin/enquiries")).data.items;
    expect(list).toHaveLength(1);
    expect(list[0].stage).toBe("new");
    expect((await admin.call("PATCH", `/api/admin/enquiries/${list[0].id}`, { stage: "discovery", valueCents: 500000 })).status).toBe(200);
    expect((await admin.call("PATCH", `/api/admin/enquiries/${list[0].id}`, { stage: "bogus" })).status).toBe(400);
    const events = (await admin.call("GET", `/api/admin/enquiries/${list[0].id}/events`)).data.items;
    expect(events.length).toBe(2);
    expect((await admin.call("GET", "/api/admin/overview")).data.counts.users).toBe(1);

    const other = await app.signUp("client@example.com");
    const orgId = other.me.org.id;
    expect((await admin.call("POST", `/api/admin/organisations/${orgId}/plan`, { plan: "professional", months: 12 })).status).toBe(200);
    expect((await other.call("GET", "/api/auth/me")).data.plan).toBe("professional");
  });

  it("serves a client portal and intake forms", async () => {
    const app = createApp({ ADMIN_SETUP_TOKEN: "a-long-setup-token-123" });
    const admin = await app.signUp("admin@example.com");
    await admin.call("POST", "/api/admin/claim", { token: "a-long-setup-token-123" });
    const user = await app.signUp("firm@example.com");
    const company = (await user.call("POST", "/api/records/company", { name: "Client Co" })).data.item;
    expect((await user.call("POST", "/api/portal-links", { companyId: company.id })).status).toBe(402);
    await admin.call("POST", `/api/admin/organisations/${user.me.org.id}/plan`, { plan: "professional" });
    const url = (await user.call("POST", "/api/portal-links", { companyId: company.id })).data.url as string;
    const token = url.split("/").pop();
    const visitor = app.client("10.2.2.2");
    expect((await visitor.call("POST", `/api/public/portal/${token}/tickets`, { subject: "Q", description: "Please help", requester: "Sam", email: "sam@client.co" })).status).toBe(201);
    const tickets = (await user.call("GET", "/api/records/ticket")).data.items;
    await user.call("POST", "/api/records/ticket_reply", { ticket_id: tickets[0].id, body: "internal", visibility: "internal" });
    await user.call("POST", "/api/records/ticket_reply", { ticket_id: tickets[0].id, body: "On it" });
    const portal = (await visitor.call("GET", `/api/public/portal/${token}`)).data;
    expect(portal.client).toBe("Client Co");
    expect(portal.tickets[0].replies.map((r: { body: string }) => r.body)).toEqual(["On it"]);
    expect((await visitor.call("GET", `/api/public/portal/${"0".repeat(64)}`)).status).toBe(404);

    const form = (await user.call("POST", "/api/records/form", { name: "Intake", creates: "deal", fields: [{ id: "q1", label: "What do you need?", type: "text", required: true }] })).data.item;
    expect((await visitor.call("POST", `/api/public/forms/${form.id}`, { answers: {} })).status).toBe(400);
    expect((await visitor.call("POST", `/api/public/forms/${form.id}`, { answers: { q1: "Stock sheet" } })).status).toBe(201);
    expect((await user.call("GET", "/api/records/deal")).data.items[0].data.stage).toBe("lead");
    expect((await user.call("GET", "/api/records/submission")).data.items).toHaveLength(1);
  });

  it("handles support tickets and team invitations", async () => {
    const app = createApp({ ADMIN_SETUP_TOKEN: "a-long-setup-token-123" });
    const owner = await app.signUp("o@example.com");
    const id = (await owner.call("POST", "/api/support", { subject: "Help", message: "Broken", category: "technical" })).data.id;
    await owner.call("POST", "/api/admin/claim", { token: "a-long-setup-token-123" });
    await owner.call("POST", `/api/admin/support/${id}/messages`, { message: "Fixed", status: "resolved" });
    const thread = (await owner.call("GET", `/api/support/${id}`)).data;
    expect(thread.messages).toHaveLength(2);
    expect(thread.ticket.status).toBe("resolved");

    expect((await owner.call("POST", "/api/org/invites", { email: "new@example.com", role: "member" })).status).toBe(402);
    await owner.call("POST", `/api/admin/organisations/${owner.me.org.id}/plan`, { plan: "professional" });
    const invite = (await owner.call("POST", "/api/org/invites", { email: "new@example.com", role: "viewer" })).data;
    const token = invite.url.split("/").pop();
    const invitee = await app.signUp("new@example.com");
    expect((await invitee.call("POST", "/api/invites/accept", { token })).status).toBe(200);
    const me = (await invitee.call("GET", "/api/auth/me")).data;
    expect(me.org.id).toBe(owner.me.org.id);
    expect(me.role).toBe("viewer");
    expect((await invitee.call("POST", "/api/records/company", { name: "no" })).status).toBe(403);
    expect(me.orgs).toHaveLength(2);
  });
});
