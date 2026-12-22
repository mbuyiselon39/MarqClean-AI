/**
 * Browser journeys against a running deployment with a fresh local database.
 * Use `npm run test:e2e`, which builds, starts the API and runs this file.
 *
 * BASE_URL       app under test (default http://127.0.0.1:8788)
 * ADMIN_TOKEN    the server's ADMIN_SETUP_TOKEN
 * CHROMIUM_PATH  use an existing Chromium instead of Playwright's
 * SHOTS          folder for screenshots of failures (and key screens)
 */
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8788";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "local-admin-setup-token";
const SHOTS = process.env.SHOTS ?? "test-results/e2e";
const stamp = Date.now().toString(36);
const OWNER = { name: "Thandi Owner", business: "Karoo Test Traders", email: `owner-${stamp}@example.com`, password: "Sunflower-Harvest-2026" };
const MEMBER = { name: "Pieter Member", email: `member-${stamp}@example.com`, password: "Marula-River-Stone-91" };

await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });

const problems = [];
const results = [];
let currentStep = "start";

function watch(page, who) {
  page.on("pageerror", (e) => problems.push(`[${currentStep}] ${who} page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) problems.push(`[${currentStep}] ${who} console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && !expected.some((e) => e.status === r.status() && r.url().includes(e.path))) {
      problems.push(`[${currentStep}] ${who} HTTP ${r.status()} ${r.request().method()} ${r.url().replace(BASE, "")}`);
    }
  });
}
/** Error responses a step provokes on purpose. */
const expected = [];

async function newPage(who, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  watch(page, who);
  return page;
}

async function step(name, fn, page) {
  currentStep = name;
  const started = Date.now();
  try {
    await fn();
    results.push(`ok   ${name} (${Date.now() - started} ms)`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message.split("\n").slice(0, 3).join(" | ")}`);
    if (page) await page.screenshot({ path: `${SHOTS}/fail-${results.length}.png` }).catch(() => {});
  }
}

const go = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
};
const see = async (page, text, options) => {
  await page.getByText(text, options).first().waitFor({ state: "visible" });
};
const heading = async (page, name) => {
  await page.getByRole("heading", { name }).first().waitFor({ state: "visible" });
};
const click = async (page, name, role = "button") => {
  await page.getByRole(role, { name, exact: typeof name === "string" }).first().click();
};
const fill = async (scope, label, value) => {
  await scope.getByLabel(label).first().fill(value);
};
const dialog = (page) => page.locator("dialog[open]");
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
async function downloadFrom(page, trigger) {
  const [download] = await Promise.all([page.waitForEvent("download"), trigger()]);
  const path = await download.path();
  const bytes = await readFile(path);
  return { name: download.suggestedFilename(), bytes };
}

const owner = await newPage("owner");
const visitor = await newPage("visitor");

/* ------------------------------------------------------------------ Public site */

await step("public pages render with a heading", async () => {
  const paths = [
    "/", "/pricing", "/templates", "/tools", "/data-cleaner", "/health-check", "/savings-calculator", "/automation",
    "/solutions/small-businesses", "/solutions/accountants", "/solutions/retail", "/services", "/excel-macros-vba",
    "/reconciliation-hub", "/data-toolbox", "/excel-automation", "/excel-academy", "/excel-learning", "/excel-learning/pivot-tables",
    "/about", "/privacy", "/terms", "/cookies", "/contact", "/accessibility",
    "/clean-csv-file-online", "/bank-statement-converter", "/remove-duplicates-excel", "/advanced-excel-functions",
    "/login", "/signup", "/forgot-password",
  ];
  const missing = [];
  for (const path of paths) {
    await go(visitor, path);
    const h1 = await visitor.locator("h1").first().textContent({ timeout: 8000 }).catch(() => null);
    const title = await visitor.title();
    if (!h1 || /could not find/i.test(h1) || !title) missing.push(`${path} (h1: ${h1})`);
  }
  assert(!missing.length, `no heading or 404 on: ${missing.join(", ")}`);
}, visitor);

await step("old and retired addresses redirect", async () => {
  const cases = [["/cleaner", "/data-cleaner"], ["/gpt-for-spreadsheets", "/tools"], ["/client-funds", "/excel-automation"], ["/#/reconciliation-hub", "/reconciliation-hub"]];
  for (const [from, to] of cases) {
    await go(visitor, from);
    await visitor.waitForTimeout(150);
    const path = new URL(visitor.url()).pathname;
    assert(path === to, `${from} went to ${path}, expected ${to}`);
  }
  await go(visitor, "/no-such-page");
  await heading(visitor, "We could not find that page");
}, visitor);

await step("health check on sample data hands off to the cleaner", async () => {
  await go(visitor, "/health-check");
  await click(visitor, "Try sample data");
  await see(visitor, /Data quality/);
  await click(visitor, "Clean this data");
  await visitor.waitForURL(/data-cleaner/);
  await see(visitor, "Rows out");
}, visitor);

await step("every cleaning tool tab loads", async () => {
  for (const key of ["clean", "leads", "converter", "formulas", "bank"]) {
    await go(visitor, `/data-cleaner#tool=${key}`);
    await visitor.getByRole("tabpanel").or(visitor.locator("main")).first().waitFor();
    await visitor.waitForTimeout(200);
  }
  await go(visitor, "/data-cleaner#tool=leads");
  await click(visitor, "Use sample leads");
  await see(visitor, /rows/i);
}, visitor);

await step("free template downloads as an Excel file", async () => {
  await go(visitor, "/templates");
  const file = await downloadFrom(visitor, () => visitor.getByRole("link", { name: "Download Excel" }).first().click());
  assert(file.bytes.subarray(0, 2).toString() === "PK", "template is not an xlsx (zip) file");
  assert(file.name.endsWith(".xlsx"), `unexpected file name ${file.name}`);
}, visitor);

await step("search palette opens and navigates", async () => {
  await go(visitor, "/");
  await visitor.keyboard.press("Control+k");
  await visitor.getByRole("dialog").getByRole("combobox").or(visitor.getByRole("dialog").getByRole("textbox")).first().fill("pricing");
  await visitor.keyboard.press("Enter");
  await visitor.waitForURL(/pricing/);
}, visitor);

await step("enquiry form stores a sales lead", async () => {
  await go(visitor, "/automation#enquiry");
  const form = visitor.locator("#enquiry form");
  await fill(form, "Business name", "Highveld Print");
  await fill(form, "Industry", "Printing");
  await fill(form, "Contact person", "Aisha Patel");
  await fill(form, "Email address", "aisha@example.com");
  await form.getByLabel("Type of automation").selectOption("Reconciliation");
  await fill(form, "Estimated workload", "8 hours a week");
  await fill(form, "Current process", "We tick statements by hand.");
  await fill(form, "Business problem", "Month end takes three days.");
  await fill(form, "Desired outcome", "A one-click reconciliation.");
  await form.getByLabel("Budget range").selectOption({ index: 2 });
  await form.getByLabel("Timeline").selectOption({ index: 1 });
  await click(visitor, "Send enquiry");
  await see(visitor, "Your enquiry has been received");
}, visitor);

await step("pricing buttons lead to sign-up or the plan request form", async () => {
  await go(visitor, "/pricing");
  await click(visitor, "Choose Business", "link");
  await visitor.waitForURL(/\/signup\?next=/);
  await see(visitor, "Business plan, R599 a month");
  await go(visitor, "/pricing");
  await click(visitor, "Contact sales", "link");
  await visitor.waitForURL(/\/contact\?plan=enterprise$/);
  const form = visitor.locator("main form");
  await fill(form, "Your name", "Naledi Dube");
  await fill(form, "Business name", "Ubuntu Freight");
  await fill(form, "Email address", "naledi@example.com");
  await click(visitor, "Send plan request");
  await see(visitor, "We received your request for the Enterprise plan.");
}, visitor);

/* ------------------------------------------------------------------ Account */

await step("sign up, then verify the email address", async () => {
  await go(owner, "/signup");
  await fill(owner, "Your name", OWNER.name);
  await fill(owner, "Business name", OWNER.business);
  await fill(owner, "Work email", OWNER.email);
  await fill(owner, "Password", OWNER.password);
  await owner.getByRole("checkbox").check();
  await click(owner, "Create free account");
  await owner.getByRole("link", { name: "verify your email" }).click();
  await see(owner, "Your email address is confirmed.");
  await click(owner, "Go to dashboard", "link");
  await heading(owner, /Welcome, Thandi/);
}, owner);

await step("load sample data and see dashboard insights", async () => {
  await click(owner, "Load sample data");
  await see(owner, "You are exploring sample data");
  await see(owner, "Business insights");
  await owner.screenshot({ path: `${SHOTS}/dashboard.png`, fullPage: true });
}, owner);

await step("every workspace section renders without errors", async () => {
  const sections = ["", "cleaning", "reconciliation", "reports", "trackers", "files", "projects", "tasks", "time", "tickets", "clients", "deals", "invoices", "forms", "subscription", "billing", "settings", "support"];
  const bad = [];
  for (const section of sections) {
    await go(owner, section ? `/app/${section}` : "/app");
    await owner.locator("main h1").first().waitFor();
    await owner.waitForTimeout(150);
    const alerts = await owner.locator("main [role=alert]").allTextContents();
    if (alerts.length) bad.push(`${section || "overview"}: ${alerts.join(" / ")}`);
  }
  assert(!bad.length, bad.join("; "));
  // Private pages stay out of search, and in-app navigation keeps section titles.
  await owner.locator("aside").getByRole("link", { name: "Invoices", exact: true }).click();
  await owner.waitForURL(/\/app\/invoices$/);
  await owner.waitForFunction(() => document.title === "Invoices | MarqClean AI");
  assert((await owner.locator('meta[name="robots"]').getAttribute("content")) === "noindex, nofollow", "dashboard is indexable");
  await go(owner, "/");
  assert((await owner.locator('meta[name="robots"]').getAttribute("content")) === "index, follow", "home is not indexable");
}, owner);

await step("clean sample data and save a report", async () => {
  await go(owner, "/app/cleaning");
  await click(owner, "Try sample data");
  await see(owner, "Rows out");
  await see(owner, "Column rules are part of the Business plan");
  await click(owner, "Save run and report");
  await click(owner, "Open report", "link");
  await see(owner, "Rows checked");
  const file = await downloadFrom(owner, () => owner.getByRole("button", { name: "Excel" }).click());
  assert(file.bytes.subarray(0, 2).toString() === "PK", "report export is not an xlsx file");
}, owner);

await step("reconcile the sample statement and ledger", async () => {
  await go(owner, "/app/reconciliation");
  await click(owner, "Try sample statement and ledger");
  await heading(owner, "Results");
  const file = await downloadFrom(owner, () => owner.getByRole("button", { name: "Download Excel report" }).click());
  assert(file.bytes.subarray(0, 2).toString() === "PK", "reconciliation export is not an xlsx file");
  await click(owner, "Save run and report");
  await see(owner, "Saved to your workspace.");
}, owner);

await step("tracker rows are saved", async () => {
  await go(owner, "/app/trackers");
  await click(owner, "New tracker");
  await click(dialog(owner), "Create");
  await click(owner, "Add row");
  const cell = owner.getByLabel("Reference, row 1");
  await cell.fill("INV-77");
  await cell.blur();
  await owner.waitForTimeout(600);
  await owner.reload({ waitUntil: "networkidle" });
  assert((await owner.getByLabel("Reference, row 1").inputValue()) === "INV-77", "tracker cell did not persist");
}, owner);

await step("project, task, time entry and invoice", async () => {
  await go(owner, "/app/projects");
  await click(owner, "New project");
  await fill(dialog(owner), "Project name", "Year-end clean-up");
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });
  await click(owner, "Year-end clean-up");
  await click(owner, "New task");
  await fill(dialog(owner), "Task", "Match supplier statements");
  await click(dialog(owner), "Save");
  await see(owner, "Match supplier statements");

  await go(owner, "/app/time");
  await click(owner, "New time entry");
  await dialog(owner).getByLabel("Project").selectOption({ label: "Year-end clean-up" });
  await fill(dialog(owner), "What did you work on?", "Statement matching");
  await fill(dialog(owner), "Hours", "2.5");
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });

  await go(owner, "/app/invoices");
  await click(owner, "New invoice");
  await dialog(owner).getByLabel("Client").selectOption({ index: 1 });
  await dialog(owner).getByLabel("Line 1 description").fill("Data clean-up");
  await dialog(owner).getByLabel("Line 1 unit price").fill("1000");
  await see(owner, /1[\s,\u00a0]?150[.,]00/);
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });
  await click(owner, "INV-0001");
  await click(owner, "Mark as sent");
  await see(owner, "Invoice updated");
}, owner);

await step("ticket, deal and client records", async () => {
  await go(owner, "/app/clients");
  await click(owner, "New client");
  await fill(dialog(owner), "Company name", "Lumen Consulting");
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });
  await click(owner, "Lumen Consulting");
  await see(owner, "Available on Business");

  await go(owner, "/app/tickets");
  await click(owner, "New ticket");
  await fill(dialog(owner), "Subject", "Cannot open the March report");
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });
  await owner.getByRole("button", { name: "Cannot open the March report" }).first().click();
  await fill(owner, "Reply", "We are looking at it.");
  await click(owner, "Add reply");
  await see(owner, "We are looking at it.");

  await go(owner, "/app/deals");
  await click(owner, "New deal");
  await fill(dialog(owner), "Deal name", "Quarterly reporting pack");
  await fill(dialog(owner), "Value", "12500");
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });
  await see(owner, "Quarterly reporting pack");
}, owner);

await step("forms are blocked on the Free plan", async () => {
  expected.push({ status: 402, path: "/api/records/form" });
  await go(owner, "/app/forms");
  await see(owner, "Public forms are part of the Professional and Enterprise plans.");
  await click(owner, "New form");
  await fill(dialog(owner), "Form name", "Contact us");
  await click(dialog(owner), "Save");
  await see(owner, /does not include this/);
  await click(dialog(owner), "Cancel");
}, owner);

await step("subscription page offers a plan request while payments are off", async () => {
  await go(owner, "/app/subscription?plan=starter");
  await heading(owner, /Upgrade to Starter for R199/);
  await see(owner, "Card payments are not set up yet.");
  await click(owner, "Request activation", "link");
  await owner.waitForURL(/\/contact\?plan=starter$/);
  await heading(owner, "Get the Starter plan");
  // Signed-in customers find their details already filled in.
  assert((await owner.getByLabel("Email address").inputValue()) === OWNER.email, "email is not filled in");
  await click(owner, "Send plan request");
  await see(owner, "We received your request for the Starter plan.");
}, owner);

await step("support ticket is opened", async () => {
  await go(owner, "/app/support");
  await click(owner, "New ticket");
  await fill(dialog(owner), "Subject", "How do I import my bank file?");
  await fill(dialog(owner), "Message", "The statement is a PDF.");
  await click(dialog(owner), "Send");
  await heading(owner, "How do I import my bank file?");
}, owner);

/* ------------------------------------------------------------------ Admin */

await step("claim admin access, answer support and move the enquiry", async () => {
  await go(owner, "/admin");
  await fill(owner, "Setup token", ADMIN_TOKEN);
  await click(owner, "Claim access");
  await heading(owner, "Deployment");
  await owner.screenshot({ path: `${SHOTS}/admin.png`, fullPage: true });

  await go(owner, "/admin/support");
  await click(owner, "How do I import my bank file?");
  await fill(dialog(owner), "Reply", "Use Data cleaning, then Bank statements.");
  await click(dialog(owner), "Send reply");
  await dialog(owner).waitFor({ state: "detached" });

  await go(owner, "/admin/enquiries");
  await owner.getByRole("button", { name: /Highveld Print/ }).first().click();
  await dialog(owner).getByLabel("Stage").selectOption("qualified");
  await fill(dialog(owner), "Estimated value (ZAR)", "15000");
  await click(dialog(owner), "Save");
  await see(owner, "Enquiry updated");

  for (const tab of ["users", "billing", "templates", "activity"]) {
    await go(owner, `/admin/${tab}`);
    await owner.locator("main table").first().waitFor();
  }
}, owner);

await step("admin activates the Professional plan", async () => {
  await go(owner, "/admin/workspaces");
  await owner.getByRole("row", { name: new RegExp(OWNER.business) }).getByRole("button", { name: "Set plan" }).click();
  await dialog(owner).getByLabel("Plan").selectOption("professional");
  await click(dialog(owner), "Save plan");
  await dialog(owner).waitFor({ state: "detached" });
  await go(owner, "/app");
  await see(owner, "Professional");
}, owner);

await step("support reply reaches the customer", async () => {
  await go(owner, "/app/support");
  await click(owner, /How do I import my bank file/, "link");
  await see(owner, "Use Data cleaning, then Bank statements.");
}, owner);

/* ------------------------------------------------------------------ Portal, forms, team */

await step("client portal: share a link, client raises a request", async () => {
  await go(owner, "/app/clients");
  await click(owner, "Lumen Consulting");
  await click(owner, "Create link");
  const url = (await owner.getByText(/\/portal\/[a-f0-9]{64}/).first().textContent()).match(/https?:\S+\/portal\/[a-f0-9]{64}/)[0];
  await go(visitor, new URL(url).pathname);
  await heading(visitor, "Lumen Consulting");
  await click(visitor, "New request");
  await fill(dialog(visitor), "Your name", "Lindiwe");
  await fill(dialog(visitor), "Your email", "lindiwe@example.com");
  await fill(dialog(visitor), "Subject", "Please add our April invoice");
  await fill(dialog(visitor), "How can we help?", "We cannot find it.");
  await click(dialog(visitor), "Send request");
  await see(visitor, "Please add our April invoice");
  await go(owner, "/app/tickets");
  await see(owner, "Please add our April invoice");
}, owner);

await step("public form creates a response and a ticket", async () => {
  await go(owner, "/app/forms");
  await click(owner, "New form");
  await fill(dialog(owner), "Form name", "Website contact");
  await click(dialog(owner), "Save");
  await dialog(owner).waitFor({ state: "detached" });
  await click(owner, "Website contact");
  const url = (await owner.getByText(/\/forms\/rec_/).first().textContent()).trim();
  await go(visitor, new URL(url).pathname);
  await fill(visitor, "Your name", "Sipho");
  await fill(visitor, "Email address", "sipho@example.com");
  await fill(visitor, "How can we help?", "Quote for monthly reconciliations.");
  await click(visitor, "Submit");
  await see(visitor, "Thank you");
  await owner.reload({ waitUntil: "networkidle" });
  await see(owner, "Quote for monthly reconciliations.");
}, owner);

const member = await newPage("member");
await step("invite a team member who signs up and joins", async () => {
  await go(owner, "/app/settings");
  await fill(owner, "Invite by email", MEMBER.email);
  await click(owner, "Invite");
  const url = (await owner.getByText(/\/invite\/[a-f0-9]{64}/).first().textContent()).match(/https?:\S+\/invite\/[a-f0-9]{64}/)[0];
  await go(member, new URL(url).pathname);
  await click(member, "Create an account", "link");
  await fill(member, "Your name", MEMBER.name);
  await fill(member, "Work email", MEMBER.email);
  await fill(member, "Password", MEMBER.password);
  await member.getByRole("checkbox").check();
  await click(member, "Create free account");
  await click(member, "Continue");
  await click(member, "Accept invitation");
  await member.waitForURL(/\/app$/);
  await see(member, `You have joined ${OWNER.business}.`);
  await member.getByLabel("Workspace").locator("option:checked", { hasText: OWNER.business }).waitFor({ state: "attached" });
  await owner.reload({ waitUntil: "networkidle" });
  await see(owner, MEMBER.email);
}, member);

await step("a member cannot open platform admin data", async () => {
  expected.push({ status: 403, path: "/api/admin/" });
  const status = await member.evaluate(async () => (await fetch("/api/admin/users")).status);
  assert(status === 403, `expected 403, got ${status}`);
}, member);

/* ------------------------------------------------------------------ Account data */

await step("export data, change password and sign in again", async () => {
  await go(owner, "/app/settings");
  const file = await downloadFrom(owner, () => owner.getByRole("link", { name: "Export data" }).click());
  const data = JSON.parse(file.bytes.toString());
  assert(data.user.email === OWNER.email && Array.isArray(data.records) && data.records.length > 0, "export is missing data");

  const next = `${OWNER.password}-new`;
  await fill(owner, "Current password", OWNER.password);
  await fill(owner, "New password", next);
  await click(owner, "Change");
  await see(owner, "Password changed.");
  OWNER.password = next;

  await click(owner, "Sign out");
  await owner.waitForURL(`${BASE}/`);
  await go(owner, "/app/settings");
  await owner.waitForURL(/\/login\?next=/);
  await fill(owner, "Email address", OWNER.email);
  await fill(owner, "Password", OWNER.password);
  await click(owner, "Sign in");
  await heading(owner, "Settings");
}, owner);

await step("forgotten password can be reset", async () => {
  await go(visitor, "/forgot-password");
  await fill(visitor, "Email address", MEMBER.email);
  await click(visitor, "Send reset link");
  await visitor.getByRole("link", { name: "Development reset link" }).click();
  const next = `${MEMBER.password}-reset`;
  await fill(visitor, "New password", next);
  await click(visitor, "Save password");
  await see(visitor, "Your password has been changed.");
  MEMBER.password = next;
}, visitor);

await step("wrong password is refused", async () => {
  expected.push({ status: 401, path: "/api/auth/login" });
  await go(visitor, "/login");
  await fill(visitor, "Email address", OWNER.email);
  await fill(visitor, "Password", "not-the-password-123");
  await click(visitor, "Sign in");
  await see(visitor, "Email or password is incorrect.");
}, visitor);

await step("member deletes their account", async () => {
  await go(member, "/login?next=/app/settings");
  await fill(member, "Email address", MEMBER.email);
  await fill(member, "Password", MEMBER.password);
  await click(member, "Sign in");
  await click(member, "Delete account");
  await fill(dialog(member), "Your password", MEMBER.password);
  await fill(dialog(member), "Type DELETE to confirm", "DELETE");
  await click(dialog(member), "Delete permanently");
  await member.waitForURL(`${BASE}/`);
  expected.push({ status: 401, path: "/api/auth/login" });
  await go(member, "/login");
  await fill(member, "Email address", MEMBER.email);
  await fill(member, "Password", MEMBER.password);
  await click(member, "Sign in");
  await see(member, "Email or password is incorrect.");
}, member);

/* ------------------------------------------------------------------ Small screens */

await step("small screens fit without sideways scrolling or clipped controls", async () => {
  const phone = await newPage("phone", { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const wide = [];
  const check = async (path) => {
    if (path) await go(phone, path);
    await phone.waitForTimeout(250);
    const size = await phone.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const inScroller = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (getComputedStyle(p).overflowX !== "visible") return true;
        }
        return false;
      };
      const offScreen = [...document.querySelectorAll("a, button, input, select, textarea")]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width > 1 && box.right > width + 1 && !inScroller(el);
        })
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}"`);
      return { scroll: document.documentElement.scrollWidth, width, offScreen };
    });
    if (size.scroll > size.width + 1 || size.offScreen.length) wide.push(`${path ?? phone.url()} ${size.scroll}/${size.width} ${size.offScreen.join(", ")}`);
  };
  for (const path of ["/", "/pricing", "/templates", "/tools", "/data-cleaner", "/health-check", "/savings-calculator", "/automation", "/solutions/retail", "/reconciliation-hub", "/data-toolbox", "/excel-automation", "/excel-academy", "/excel-learning", "/excel-learning/pivot-tables", "/services", "/cash-flow-models", "/contact?plan=business", "/login", "/signup?next=%2Fapp%2Fsubscription%3Fplan%3Dstarter", "/privacy"]) await check(path);
  await go(phone, "/");
  await click(phone, "Open menu");
  await phone.screenshot({ path: `${SHOTS}/phone-menu.png` });
  await check();
  await phone.locator("#mobile-menu").getByRole("button", { name: "Search" }).click();
  await phone.getByRole("dialog", { name: "Search MarqClean AI" }).waitFor();
  await phone.keyboard.press("Escape");

  await go(phone, "/login");
  await fill(phone, "Email address", OWNER.email);
  await fill(phone, "Password", OWNER.password);
  await click(phone, "Sign in");
  await phone.waitForURL(/\/app/);
  for (const path of ["/app", "/app/cleaning", "/app/reconciliation", "/app/reports", "/app/projects", "/app/tasks", "/app/invoices", "/app/subscription", "/app/settings", "/admin"]) await check(path);
  await go(phone, "/app");
  await click(phone, "Open menu");
  await phone.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Invoices" }).click();
  await phone.waitForURL(/invoices/);
  await check("/");
  await phone.screenshot({ path: `${SHOTS}/phone-home-signed-in.png` });
  await phone.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/", "/pricing", "/data-cleaner", "/app"]) await check(path);
  await phone.context().close();
  assert(!wide.length, wide.join("; "));
});

await browser.close();
console.log(results.join("\n"));
const failures = results.filter((r) => r.startsWith("FAIL")).length;
if (problems.length) console.log(`\nProblems seen in the browser:\n${[...new Set(problems)].slice(0, 60).join("\n")}`);
console.log(`\n${results.length - failures}/${results.length} journeys passed, ${problems.length} browser problems.`);
// On GitHub, also report failures as annotations so they show on the run page.
if (process.env.GITHUB_ACTIONS) {
  for (const line of [...results.filter((r) => r.startsWith("FAIL")), ...new Set(problems)].slice(0, 10)) {
    console.log(`::error title=Browser journey::${line.replace(/\s*\r?\n\s*/g, " ")}`);
  }
}
process.exit(failures || problems.length ? 1 : 0);
