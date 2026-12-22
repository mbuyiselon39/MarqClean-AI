/** The API: routing, shared protections and error handling. */
import { HttpError, json, type Env } from "./core";
import { assertSameOrigin, Router, type Ctx } from "./http";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { billingRoutes } from "./routes/billing";
import { dataRoutes } from "./routes/data";
import { publicRoutes } from "./routes/public";
import { workspaceRoutes } from "./routes/workspace";

export const router = new Router();
authRoutes(router);
workspaceRoutes(router);
dataRoutes(router);
billingRoutes(router);
publicRoutes(router);
adminRoutes(router);

/** Endpoints that work before the database is bound. */
const NO_DB = [/^\/api\/health$/, /^\/api\/templates$/, /^\/api\/templates\/[^/]+\/download$/];
/** Server-to-server callbacks that cannot send an Origin or JSON body. */
const EXTERNAL = new Set(["/api/billing/payfast/itn"]);

export async function handleRequest(request: Request, env: Env, waitUntil: (p: Promise<unknown>) => void): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  try {
    const method = request.method === "HEAD" ? "GET" : request.method;
    const match = router.match(method, pathname);
    if (!match) throw new HttpError(router.has(pathname) ? 405 : 404, "Not found.");
    if (!env.DB && !NO_DB.some((re) => re.test(pathname))) {
      if (pathname === "/api/auth/me") return json({ user: null, config: { email: false, payments: null, backend: false } });
      throw new HttpError(503, "Accounts are not switched on yet. The free tools work without an account.", "backend_unavailable");
    }
    if (method !== "GET" && !EXTERNAL.has(pathname)) assertSameOrigin(request, url);
    const ctx: Ctx = {
      request, env, url, params: match.params, waitUntil,
      db: env.DB as Ctx["db"],
      ip: request.headers.get("cf-connecting-ip") ?? "0.0.0.0",
    };
    return await match.handler(ctx);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message, code: error.code }, error.status);
    console.error("api error", pathname, error);
    return json({ error: "Something went wrong on our side. Please try again." }, 500);
  }
}
