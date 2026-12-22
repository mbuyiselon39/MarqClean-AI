import { email, first, HttpError, json, newId, oneOf, randomToken, run, safeEqual, sha256, stmt, text, all, toHex } from "../core";
import { appOrigin, audit, body, createSession, findAuth, rateLimit, readSessionCookie, requireAuth, Router, sessionCookie, setCookieJson, type Ctx, type User } from "../http";
import { emailConfigured, queueEmail } from "../email";
import { orgPlan, usage } from "../plan";
import { payfastConfigured, payfastMode } from "../payfast";
import { cancelAtProvider } from "./billing";

const HEX64 = /^[a-f0-9]{64}$/;

function authKey(value: unknown, label = "Password") {
  if (typeof value !== "string" || !HEX64.test(value)) throw new HttpError(400, `${label} is required.`);
  return value;
}

export async function hashAuthKey(key: string, salt: string) {
  return sha256(`${salt}:${key}`);
}

async function issueToken(ctx: Ctx, userId: string, kind: "verify" | "reset", ttlMs: number) {
  const token = randomToken();
  await run(ctx.db, "DELETE FROM auth_tokens WHERE user_id = ? AND kind = ?", userId, kind);
  await run(ctx.db, "INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)",
    newId("tok"), userId, kind, await sha256(token), Date.now() + ttlMs);
  return token;
}

async function consumeToken(ctx: Ctx, token: unknown, kind: "verify" | "reset") {
  if (typeof token !== "string" || !HEX64.test(token)) throw new HttpError(400, "This link is not valid.");
  const row = await first<{ id: string; user_id: string }>(
    ctx.db, "SELECT id, user_id FROM auth_tokens WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?",
    await sha256(token), kind, Date.now());
  if (!row) throw new HttpError(400, "This link has expired or was already used. Request a new one.");
  return row;
}

async function sendVerification(ctx: Ctx, user: { id: string; email: string; name: string }) {
  const token = await issueToken(ctx, user.id, "verify", 48 * 3600_000);
  const url = `${appOrigin(ctx)}/verify-email?token=${token}`;
  queueEmail(ctx, user.email, "verification", { name: user.name, url });
  return url;
}

const devLink = (ctx: Ctx, url: string) => (ctx.env.DEV_EXPOSE_LINKS ? { devLink: url } : {});

async function session(ctx: Ctx, userId: string, orgId: string | null) {
  return sessionCookie(ctx, await createSession(ctx, userId, orgId));
}

export async function createOrg(ctx: Ctx, userId: string, name: string) {
  const orgId = newId("org");
  const now = Date.now();
  await ctx.db.batch([
    stmt(ctx.db, "INSERT INTO organisations (id, name, owner_id, created_at) VALUES (?, ?, ?, ?)", orgId, name, userId, now),
    stmt(ctx.db, "INSERT INTO memberships (id, org_id, user_id, role, created_at) VALUES (?, ?, ?, 'owner', ?)", newId("mem"), orgId, userId, now),
  ]);
  return orgId;
}

export async function mePayload(ctx: Ctx, userId: string, orgId: string, role: string) {
  const user = await first<User>(ctx.db, "SELECT * FROM users WHERE id = ?", userId);
  const org = await first(ctx.db, "SELECT id, name, industry, currency, owner_id FROM organisations WHERE id = ?", orgId);
  const { plan, subscription } = await orgPlan(ctx, orgId);
  const orgs = await all(ctx.db, "SELECT o.id, o.name, m.role FROM memberships m JOIN organisations o ON o.id = m.org_id WHERE m.user_id = ? ORDER BY m.created_at", userId);
  return {
    user: user && { id: user.id, email: user.email, name: user.name, emailVerified: Boolean(user.email_verified_at), isPlatformAdmin: Boolean(user.is_platform_admin) },
    org,
    orgs,
    role,
    plan: plan.key,
    subscription: subscription && {
      status: subscription.status,
      plan: subscription.plan_key,
      periodEnd: subscription.current_period_end,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
      provider: subscription.provider,
    },
    usage: await usage(ctx.db, orgId),
  };
}

export function authRoutes(router: Router) {
  router.post("/api/auth/signup", async (ctx) => {
    await rateLimit(ctx, `signup:${ctx.ip}`, 10, 3600_000);
    const input = await body(ctx);
    const name = text(input.name, "Your name", { max: 80 });
    const address = email(input.email);
    const key = authKey(input.key);
    const business = text(input.businessName, "Business name", { max: 120, optional: true });
    if (await first(ctx.db, "SELECT id FROM users WHERE email = ?", address)) throw new HttpError(409, "An account with this email already exists. Sign in instead.");
    const userId = newId("usr");
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const now = Date.now();
    await run(ctx.db, "INSERT INTO users (id, email, name, password_hash, password_salt, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      userId, address, name, await hashAuthKey(key, salt), salt, now, now);
    const orgId = await createOrg(ctx, userId, business || `${name}'s workspace`);
    await audit(ctx, "auth.signup", { userId, orgId });
    queueEmail(ctx, address, "welcome", { name, url: `${appOrigin(ctx)}/app` });
    const url = await sendVerification(ctx, { id: userId, email: address, name });
    return setCookieJson({ ...(await mePayload(ctx, userId, orgId, "owner")), ...devLink(ctx, url) }, await session(ctx, userId, orgId), 201);
  });

  router.post("/api/auth/login", async (ctx) => {
    const input = await body(ctx);
    const address = email(input.email);
    const key = authKey(input.key);
    await rateLimit(ctx, `login:${ctx.ip}`, 30, 15 * 60_000);
    await rateLimit(ctx, `login:${address}`, 8, 15 * 60_000);
    const user = await first<User>(ctx.db, "SELECT * FROM users WHERE email = ?", address);
    const expected = user?.password_hash ?? "0".repeat(64);
    const actual = await hashAuthKey(key, user?.password_salt ?? "0".repeat(32));
    if (!user || !safeEqual(actual, expected)) {
      await audit(ctx, "auth.login_failed", { detail: { email: address } });
      throw new HttpError(401, "Email or password is incorrect.");
    }
    if (user.disabled_at) throw new HttpError(403, "This account has been disabled. Contact support.");
    let membership = await first<{ org_id: string; role: string }>(ctx.db, "SELECT org_id, role FROM memberships WHERE user_id = ? ORDER BY created_at LIMIT 1", user.id);
    if (!membership) membership = { org_id: await createOrg(ctx, user.id, `${user.name}'s workspace`), role: "owner" };
    await audit(ctx, "auth.login", { userId: user.id, orgId: membership.org_id });
    return setCookieJson(await mePayload(ctx, user.id, membership.org_id, membership.role), await session(ctx, user.id, membership.org_id));
  });

  router.post("/api/auth/logout", async (ctx) => {
    const token = readSessionCookie(ctx.request);
    if (token) await run(ctx.db, "DELETE FROM sessions WHERE token_hash = ?", await sha256(token));
    return setCookieJson({ ok: true }, sessionCookie(ctx, "", 0));
  });

  router.get("/api/auth/me", async (ctx) => {
    const auth = await findAuth(ctx);
    const config = {
      email: emailConfigured(ctx),
      payments: payfastConfigured(ctx.env) ? payfastMode(ctx.env) : null,
    };
    if (!auth) return json({ user: null, config });
    return json({ ...(await mePayload(ctx, auth.user.id, auth.org.id, auth.role)), config });
  });

  router.post("/api/auth/org", async (ctx) => {
    const auth = await requireAuth(ctx);
    const input = await body(ctx);
    const orgId = text(input.orgId, "Workspace", { max: 64 });
    const membership = await first<{ role: string }>(ctx.db, "SELECT role FROM memberships WHERE org_id = ? AND user_id = ?", orgId, auth.user.id);
    if (!membership) throw new HttpError(404, "Workspace not found.");
    await run(ctx.db, "UPDATE sessions SET org_id = ? WHERE id = ?", orgId, auth.sessionId);
    return json(await mePayload(ctx, auth.user.id, orgId, membership.role));
  });

  router.post("/api/auth/verify", async (ctx) => {
    const input = await body(ctx);
    const token = await consumeToken(ctx, input.token, "verify");
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?", now, now, token.user_id),
      stmt(ctx.db, "UPDATE auth_tokens SET used_at = ? WHERE id = ?", now, token.id),
    ]);
    await audit(ctx, "auth.verified", { userId: token.user_id });
    return json({ ok: true });
  });

  router.post("/api/auth/resend-verification", async (ctx) => {
    const auth = await requireAuth(ctx);
    await rateLimit(ctx, `verify:${auth.user.id}`, 3, 3600_000);
    if (auth.user.email_verified_at) return json({ ok: true, alreadyVerified: true });
    const url = await sendVerification(ctx, auth.user);
    return json({ ok: true, sent: emailConfigured(ctx), ...devLink(ctx, url) });
  });

  router.post("/api/auth/forgot", async (ctx) => {
    const input = await body(ctx);
    const address = email(input.email);
    await rateLimit(ctx, `forgot:${ctx.ip}`, 10, 3600_000);
    await rateLimit(ctx, `forgot:${address}`, 3, 3600_000);
    const user = await first<User>(ctx.db, "SELECT * FROM users WHERE email = ? AND disabled_at IS NULL", address);
    let link: { devLink?: string } = {};
    if (user) {
      const token = await issueToken(ctx, user.id, "reset", 3600_000);
      const url = `${appOrigin(ctx)}/reset-password?token=${token}`;
      queueEmail(ctx, user.email, "password_reset", { url });
      link = devLink(ctx, url);
    }
    // Same answer whether or not the account exists.
    return json({ ok: true, sent: emailConfigured(ctx), ...link });
  });

  router.post("/api/auth/reset/check", async (ctx) => {
    const input = await body(ctx);
    const token = await consumeToken(ctx, input.token, "reset");
    const user = await first<{ email: string }>(ctx.db, "SELECT email FROM users WHERE id = ?", token.user_id);
    return json({ email: user?.email });
  });

  router.post("/api/auth/reset", async (ctx) => {
    const input = await body(ctx);
    const key = authKey(input.key, "New password");
    const token = await consumeToken(ctx, input.token, "reset");
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "UPDATE users SET password_hash = ?, password_salt = ?, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?",
        await hashAuthKey(key, salt), salt, now, now, token.user_id),
      stmt(ctx.db, "UPDATE auth_tokens SET used_at = ? WHERE id = ?", now, token.id),
      stmt(ctx.db, "DELETE FROM sessions WHERE user_id = ?", token.user_id),
    ]);
    await audit(ctx, "auth.password_reset", { userId: token.user_id });
    return json({ ok: true });
  });

  router.post("/api/account/password", async (ctx) => {
    const auth = await requireAuth(ctx);
    await rateLimit(ctx, `pwchange:${auth.user.id}`, 8, 15 * 60_000);
    const input = await body(ctx);
    const current = authKey(input.currentKey, "Current password");
    const next = authKey(input.newKey, "New password");
    if (!safeEqual(await hashAuthKey(current, auth.user.password_salt), auth.user.password_hash)) throw new HttpError(400, "Your current password is incorrect.");
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    await ctx.db.batch([
      stmt(ctx.db, "UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?", await hashAuthKey(next, salt), salt, Date.now(), auth.user.id),
      stmt(ctx.db, "DELETE FROM sessions WHERE user_id = ? AND id != ?", auth.user.id, auth.sessionId),
    ]);
    await audit(ctx, "auth.password_changed", { userId: auth.user.id });
    return json({ ok: true });
  });

  router.patch("/api/account", async (ctx) => {
    const auth = await requireAuth(ctx);
    const input = await body(ctx);
    const name = text(input.name, "Your name", { max: 80 });
    await run(ctx.db, "UPDATE users SET name = ?, updated_at = ? WHERE id = ?", name, Date.now(), auth.user.id);
    return json({ ok: true });
  });

  router.get("/api/account/export", async (ctx) => {
    const auth = await requireAuth(ctx);
    const orgId = auth.org.id;
    const query = (sql: string, ...binds: unknown[]) => all(ctx.db, sql, ...binds);
    const data = {
      exportedAt: new Date().toISOString(),
      user: { email: auth.user.email, name: auth.user.name, createdAt: auth.user.created_at },
      workspace: auth.org,
      records: auth.role === "viewer" ? [] : await query("SELECT type, data, created_at FROM records WHERE org_id = ?", orgId),
      reports: await query("SELECT title, kind, content, created_at FROM reports WHERE org_id = ?", orgId),
      files: await query("SELECT name, size_bytes, row_count, created_at FROM uploaded_files WHERE org_id = ?", orgId),
      trackers: await query("SELECT id, name, columns FROM trackers WHERE org_id = ?", orgId),
      trackerRows: await query("SELECT tracker_id, data FROM tracker_rows WHERE org_id = ?", orgId),
      supportTickets: await query("SELECT subject, status, created_at FROM support_tickets WHERE user_id = ?", auth.user.id),
      invoices: auth.role === "owner" || auth.role === "admin" ? await query("SELECT number, description, amount_cents, issued_at FROM invoices WHERE org_id = ?", orgId) : [],
    };
    await audit(ctx, "account.export", { userId: auth.user.id, orgId });
    return new Response(JSON.stringify(data, null, 2), {
      headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="marqclean-export.json"', "cache-control": "no-store" },
    });
  });

  router.post("/api/account/delete", async (ctx) => {
    const auth = await requireAuth(ctx);
    await rateLimit(ctx, `delete:${auth.user.id}`, 5, 3600_000);
    const input = await body(ctx);
    const key = authKey(input.key);
    oneOf(input.confirm, ["DELETE"] as const, "confirmation (type DELETE)");
    if (!safeEqual(await hashAuthKey(key, auth.user.password_salt), auth.user.password_hash)) throw new HttpError(400, "Your password is incorrect.");
    const owned = await all<{ id: string; others: number }>(
      ctx.db,
      "SELECT o.id, (SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id AND m.user_id != ?1) AS others FROM organisations o WHERE o.owner_id = ?1",
      auth.user.id);
    if (owned.some((o) => o.others > 0)) throw new HttpError(409, "Remove other team members from your workspace before deleting your account.");
    for (const org of owned) {
      const subs = await all<{ id: string; provider_token: string | null }>(ctx.db, "SELECT id, provider_token FROM subscriptions WHERE org_id = ? AND status IN ('active', 'past_due') AND provider = 'payfast'", org.id);
      for (const sub of subs) if (sub.provider_token) await cancelAtProvider(ctx, sub.provider_token);
    }
    await audit(ctx, "account.deleted", { userId: auth.user.id, detail: { orgs: owned.map((o) => o.id) } });
    await ctx.db.batch([
      ...owned.map((o) => stmt(ctx.db, "DELETE FROM organisations WHERE id = ?", o.id)),
      stmt(ctx.db, "DELETE FROM users WHERE id = ?", auth.user.id),
    ]);
    return setCookieJson({ ok: true }, sessionCookie(ctx, "", 0));
  });
}
