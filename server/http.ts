import { all, first, HttpError, json, newId, run, safeEqual, sha256, type DB, type Env } from "./core";

export type User = {
  id: string;
  email: string;
  name: string;
  email_verified_at: number | null;
  is_platform_admin: number;
  disabled_at: number | null;
  password_hash: string;
  password_salt: string;
  created_at: number;
};

export type Org = { id: string; name: string; industry: string | null; currency: string; owner_id: string };
export type Role = "owner" | "admin" | "member" | "viewer";

export type Ctx = {
  request: Request;
  env: Env;
  url: URL;
  params: Record<string, string>;
  waitUntil: (p: Promise<unknown>) => void;
  db: DB;
  ip: string;
};

export type Auth = { user: User; org: Org; role: Role; sessionId: string };

type Handler = (ctx: Ctx) => Promise<Response>;
type Route = { method: string; pattern: RegExp; keys: string[]; handler: Handler };

export class Router {
  private routes: Route[] = [];

  add(method: string, path: string, handler: Handler) {
    const keys: string[] = [];
    const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_m, key: string) => (keys.push(key), "([^/]+)"))}$`);
    this.routes.push({ method, pattern, keys, handler });
    return this;
  }
  get = (path: string, h: Handler) => this.add("GET", path, h);
  post = (path: string, h: Handler) => this.add("POST", path, h);
  patch = (path: string, h: Handler) => this.add("PATCH", path, h);
  delete = (path: string, h: Handler) => this.add("DELETE", path, h);

  match(method: string, pathname: string) {
    for (const route of this.routes) {
      const m = route.pattern.exec(pathname);
      if (!m || route.method !== method) continue;
      const params: Record<string, string> = {};
      route.keys.forEach((key, i) => (params[key] = decodeURIComponent(m[i + 1])));
      return { handler: route.handler, params };
    }
    return null;
  }

  has(pathname: string) {
    return this.routes.some((r) => r.pattern.test(pathname));
  }
}

export function appOrigin(ctx: Ctx) {
  if (ctx.env.APP_URL) return ctx.env.APP_URL.replace(/\/$/, "");
  const forwardedProto = ctx.request.headers.get("x-forwarded-proto");
  const host = ctx.request.headers.get("host") ?? ctx.url.host;
  const proto = forwardedProto ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Cross-site request protection for state-changing calls: the body must be JSON
 * (which forces a CORS preflight cross-origin) and any Origin header must match.
 */
export function assertSameOrigin(request: Request, url: URL) {
  const origin = request.headers.get("origin");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new HttpError(403, "Request blocked.");
    }
    const host = request.headers.get("host") ?? url.host;
    if (originHost !== host && originHost !== url.host) throw new HttpError(403, "Cross-origin request blocked.");
  }
  const type = request.headers.get("content-type") ?? "";
  if (request.headers.get("content-length") !== "0" && request.body && !type.includes("application/json")) {
    throw new HttpError(415, "Send JSON.");
  }
}

export async function body<T = Record<string, unknown>>(ctx: Ctx, maxBytes = 256_000): Promise<T> {
  const length = Number(ctx.request.headers.get("content-length") ?? 0);
  if (length > maxBytes) throw new HttpError(413, "That request is too large.");
  const raw = await ctx.request.text();
  if (raw.length > maxBytes) throw new HttpError(413, "That request is too large.");
  if (!raw) return {} as T;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) throw new Error();
    return parsed as T;
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

const COOKIE = "mc_session";
const SESSION_DAYS = 30;

export function readSessionCookie(request: Request) {
  const header = request.headers.get("cookie") ?? "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`));
  return match?.[1] ?? null;
}

export function sessionCookie(ctx: Ctx, token: string, maxAge = SESSION_DAYS * 86400) {
  const host = ctx.request.headers.get("host") ?? ctx.url.host;
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) && ctx.url.protocol === "http:" && !ctx.env.PREVIEW_COOKIES;
  const site = ctx.env.PREVIEW_COOKIES ? "SameSite=None; Partitioned" : "SameSite=Lax";
  return `${COOKIE}=${token}; Path=/; HttpOnly; ${site}; Max-Age=${maxAge}${local ? "" : "; Secure"}`;
}

export async function createSession(ctx: Ctx, userId: string, orgId: string | null) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  const now = Date.now();
  await run(ctx.db, "INSERT INTO sessions (id, user_id, token_hash, org_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId("ses"), userId, await sha256(token), orgId, now, now + SESSION_DAYS * 86400_000);
  return token;
}

export async function findAuth(ctx: Ctx): Promise<Auth | null> {
  const token = readSessionCookie(ctx.request);
  if (!token) return null;
  const session = await first<{ id: string; user_id: string; org_id: string | null }>(
    ctx.db, "SELECT id, user_id, org_id FROM sessions WHERE token_hash = ? AND expires_at > ?", await sha256(token), Date.now());
  if (!session) return null;
  const user = await first<User>(ctx.db, "SELECT * FROM users WHERE id = ? AND disabled_at IS NULL", session.user_id);
  if (!user) return null;
  const memberships = await all<Org & { role: Role }>(
    ctx.db,
    "SELECT o.id, o.name, o.industry, o.currency, o.owner_id, m.role FROM memberships m JOIN organisations o ON o.id = m.org_id WHERE m.user_id = ? ORDER BY m.created_at",
    user.id,
  );
  const current = memberships.find((m) => m.id === session.org_id) ?? memberships[0];
  if (!current) return null;
  const { role, ...org } = current;
  return { user, org, role, sessionId: session.id };
}

export async function requireAuth(ctx: Ctx, minimum: Role = "viewer"): Promise<Auth> {
  const auth = await findAuth(ctx);
  if (!auth) throw new HttpError(401, "Please sign in.", "unauthenticated");
  const rank: Record<Role, number> = { viewer: 0, member: 1, admin: 2, owner: 3 };
  if (rank[auth.role] < rank[minimum]) throw new HttpError(403, "Your role does not allow this.");
  return auth;
}

export async function requirePlatformAdmin(ctx: Ctx) {
  const auth = await requireAuth(ctx);
  if (!auth.user.is_platform_admin) throw new HttpError(403, "Administrator access only.");
  return auth;
}

export async function rateLimit(ctx: Ctx, key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const row = await first<{ count: number; reset_at: number }>(
    ctx.db,
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
       reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
     RETURNING count, reset_at`,
    key, now + windowMs, now,
  );
  if (row && row.count > limit) throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
}

export async function audit(ctx: Ctx, action: string, extra: { orgId?: string | null; userId?: string | null; entity?: string; entityId?: string; detail?: unknown } = {}) {
  await run(ctx.db, "INSERT INTO audit_events (id, org_id, user_id, action, entity, entity_id, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    newId("aud"), extra.orgId ?? null, extra.userId ?? null, action, extra.entity ?? null, extra.entityId ?? null,
    extra.detail === undefined ? null : JSON.stringify(extra.detail).slice(0, 2000), ctx.ip, Date.now());
}

export function setCookieJson(data: unknown, cookie: string, status = 200) {
  return json(data, status, { "set-cookie": cookie });
}

export { safeEqual };
