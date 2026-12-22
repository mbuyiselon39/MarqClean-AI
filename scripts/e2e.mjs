/**
 * Run the browser journeys against the real stack: built site, Pages Functions
 * and a throwaway local D1 database, then once more without a database.
 *
 *   npx playwright-core install chromium   # once
 *   npm run test:e2e
 *
 * Set SKIP_BUILD=1 to reuse dist/, or CHROMIUM_PATH to use another Chromium.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.E2E_PORT ?? 8799);
const TOKEN = "e2e-admin-setup-token";
const state = await mkdtemp(join(tmpdir(), "marqclean-e2e-"));
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

/** Serve dist/ with Pages Functions, run a journey file against it, then stop. */
async function journeys(file, port, serverArgs) {
  const server = spawn(
    "npx",
    ["wrangler", "pages", "dev", "dist", "--ip", "127.0.0.1", "--port", String(port), "--compatibility-date=2026-12-01", "--show-interactive-dev-session=false", ...serverArgs],
    { env, stdio: ["ignore", "pipe", "pipe"], detached: true },
  );
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  try {
    await waitForServer(port, () => log);
    const tests = spawn("node", [file], { stdio: "inherit", env: { ...env, BASE_URL: `http://127.0.0.1:${port}`, ADMIN_TOKEN: TOKEN } });
    const status = await new Promise((resolve) => tests.on("exit", (code) => resolve(code ?? 1)));
    if (status !== 0) console.log("\nServer log (tail):\n" + log.split("\n").slice(-40).join("\n"));
    return status;
  } finally {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      // already stopped
    }
  }
}

async function waitForServer(port, log) {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The local server did not start.\n${log()}`);
}

if (!process.env.SKIP_BUILD) run("npx", ["vite", "build"]);
run("npx", ["wrangler", "d1", "migrations", "apply", "marqclean-local", "--local", "--config", "config/wrangler.local.toml", "--persist-to", state]);

let status = 1;
try {
  const full = await journeys("tests/e2e/journeys.mjs", PORT, [
    "--d1", "DB=marqclean-local", "--persist-to", state,
    "--binding", "DEV_EXPOSE_LINKS=1", `ADMIN_SETUP_TOKEN=${TOKEN}`,
  ]);
  const staticOnly = await journeys("tests/e2e/static-mode.mjs", PORT + 1, ["--persist-to", join(state, "static")]);
  status = full || staticOnly;
} finally {
  await rm(state, { recursive: true, force: true });
}
process.exit(status);
