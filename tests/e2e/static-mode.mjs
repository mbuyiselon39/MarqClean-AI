/**
 * The site without a database, which is how a deployment behaves until the D1
 * binding is added: every public page and tool must work, and nothing may lead
 * to a dead end. Run by scripts/e2e.mjs.
 */
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8789";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
page.setDefaultTimeout(10_000);

const problems = [];
page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
page.on("response", (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`));

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(`ok   ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message.split("\n").slice(0, 3).join(" | ")}`);
  }
}
const go = (path) => page.goto(BASE + path, { waitUntil: "networkidle" });
const see = (text) => page.getByText(text).first().waitFor();
const link = (name) => page.getByRole("link", { name, exact: true }).first();
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

await step("calls to action lead to the free tools, not to sign-up", async () => {
  await go("/");
  assert((await link("Try free").getAttribute("href")) === "/data-cleaner", "header link");
  assert((await page.getByRole("link", { name: "Sign in" }).count()) === 0, "sign in is offered");
  assert((await page.locator('main a[href^="/signup"]').count()) === 0, "home links to sign-up");
  await go("/pricing");
  await see("Online sign-up is not switched on for this site yet.");
  assert((await page.locator('main a[href^="/signup"]').count()) === 0, "pricing links to sign-up");
});

await step("plan buttons fall back to an email request", async () => {
  await go("/pricing");
  await link("Ask about this plan").click();
  await page.waitForURL(/\/contact\?plan=starter$/);
  await see("Sending opens your email app with the details filled in.");
});

await step("account pages explain that accounts are off", async () => {
  for (const path of ["/login", "/signup"]) {
    await go(path);
    await see("Accounts are not switched on yet");
  }
  await go("/app");
  await see("The dashboard is not switched on yet");
});

await step("templates download", async () => {
  await go("/templates");
  const [download] = await Promise.all([page.waitForEvent("download"), link("Download Excel").click()]);
  assert((await readFile(await download.path())).subarray(0, 2).toString() === "PK", "not an xlsx file");
});

await step("tools work without limits or save prompts", async () => {
  await go("/data-cleaner");
  await page.getByRole("button", { name: "Try sample data" }).click();
  await see("Rows out");
  assert((await page.getByRole("button", { name: "Save run and report" }).count()) === 0, "offers to save");
});

await step("enquiries fall back to email", async () => {
  await go("/automation#enquiry");
  await see("Submitting opens your email app with the details filled in.");
});

await browser.close();
console.log(results.join("\n"));
if (problems.length) console.log(`\nProblems seen in the browser:\n${[...new Set(problems)].slice(0, 30).join("\n")}`);
const failures = results.filter((r) => r.startsWith("FAIL")).length;
console.log(`\n${results.length - failures}/${results.length} database-free journeys passed, ${problems.length} browser problems.`);
// On GitHub, also report failures as annotations so they show on the run page.
if (process.env.GITHUB_ACTIONS) {
  for (const line of [...results.filter((r) => r.startsWith("FAIL")), ...new Set(problems)].slice(0, 10)) {
    console.log(`::error title=Browser journey::${line.replace(/\s*\r?\n\s*/g, " ")}`);
  }
}
process.exit(failures || problems.length ? 1 : 0);
