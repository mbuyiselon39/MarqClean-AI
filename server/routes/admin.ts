/** Platform administration. Every route requires a platform administrator. */
import { ENQUIRY_STAGES } from "../../shared/enquiry";
import { planByKey } from "../../shared/plans";
import { all, first, HttpError, int, json, newId, oneOf, randomToken, run, safeEqual, sha256, stmt, text } from "../core";
import { appOrigin, audit, body, rateLimit, requireAuth, requirePlatformAdmin, Router, type Ctx } from "../http";
import { emailConfigured, queueEmail } from "../email";
import { payfastConfigured, payfastMode } from "../payfast";
import { GRACE_MS, markPastDue, type SubscriptionRow } from "../plan";
import { addMonths } from "./billing";

export function adminRoutes(router: Router) {
  router.post("/api/admin/claim", async (ctx) => {
    const auth = await requireAuth(ctx);
    await rateLimit(ctx, `claim:${ctx.ip}`, 5, 3600_000);
    const secret = ctx.env.ADMIN_SETUP_TOKEN;
    if (!secret || secret.length < 16) throw new HttpError(403, "Admin setup is disabled. Set an ADMIN_SETUP_TOKEN of at least 16 characters.");
    const given = text((await body(ctx)).token, "Setup token", { max: 200 });
    if (!safeEqual(await sha256(given), await sha256(secret))) {
      await audit(ctx, "admin.claim_failed", { userId: auth.user.id });
      throw new HttpError(403, "That setup token is not correct.");
    }
    await run(ctx.db, "UPDATE users SET is_platform_admin = 1 WHERE id = ?", auth.user.id);
    await audit(ctx, "admin.claimed", { userId: auth.user.id });
    return json({ ok: true });
  });

  const guard = (handler: (ctx: Ctx, adminId: string) => Promise<Response>) => async (ctx: Ctx) => {
    const auth = await requirePlatformAdmin(ctx);
    return handler(ctx, auth.user.id);
  };

  router.get("/api/admin/overview", guard(async (ctx) => {
    const counts = await first(ctx.db,
      `SELECT (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM organisations) AS organisations,
              (SELECT COUNT(*) FROM subscriptions WHERE status = 'active') AS activeSubscriptions,
              (SELECT COALESCE(SUM(amount_cents), 0) FROM subscriptions WHERE status = 'active') AS mrrCents,
              (SELECT COALESCE(SUM(amount_cents), 0) FROM invoices) AS revenueCents,
              (SELECT COUNT(*) FROM support_tickets WHERE status IN ('open', 'pending')) AS openTickets,
              (SELECT COUNT(*) FROM processing_jobs) AS runs,
              (SELECT COUNT(*) FROM template_downloads) AS downloads`);
    const enquiries = await all(ctx.db, "SELECT stage, COUNT(*) AS n, COALESCE(SUM(value_cents), 0) AS value FROM sales_enquiries GROUP BY stage");
    const signups = await all(ctx.db, "SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM users WHERE created_at > ? GROUP BY day ORDER BY day", Date.now() - 30 * 86400_000);
    return json({ counts, enquiries, signups });
  }));

  router.get("/api/admin/status", guard(async (ctx) => json({
    email: emailConfigured(ctx),
    payments: payfastConfigured(ctx.env) ? payfastMode(ctx.env) : null,
    appUrl: appOrigin(ctx),
    setupTokenSet: Boolean(ctx.env.ADMIN_SETUP_TOKEN),
    testSwitches: [ctx.env.PAYFAST_SKIP_REMOTE_CHECKS && "PAYFAST_SKIP_REMOTE_CHECKS", ctx.env.PREVIEW_COOKIES && "PREVIEW_COOKIES", ctx.env.DEV_EXPOSE_LINKS && "DEV_EXPOSE_LINKS"].filter(Boolean),
  })));

  router.get("/api/admin/users", guard(async (ctx) => {
    const q = `%${(ctx.url.searchParams.get("q") ?? "").slice(0, 80)}%`;
    const items = await all(ctx.db,
      `SELECT u.id, u.email, u.name, u.email_verified_at AS verifiedAt, u.is_platform_admin AS isAdmin, u.disabled_at AS disabledAt, u.created_at AS createdAt,
              (SELECT COUNT(*) FROM memberships m WHERE m.user_id = u.id) AS workspaces
       FROM users u WHERE u.email LIKE ?1 OR u.name LIKE ?1 ORDER BY u.created_at DESC LIMIT 200`, q);
    return json({ items });
  }));

  router.patch("/api/admin/users/:id", guard(async (ctx, adminId) => {
    if (ctx.params.id === adminId) throw new HttpError(400, "You cannot disable your own account.");
    const disabled = Boolean((await body(ctx)).disabled);
    await ctx.db.batch([
      stmt(ctx.db, "UPDATE users SET disabled_at = ?, updated_at = ? WHERE id = ?", disabled ? Date.now() : null, Date.now(), ctx.params.id),
      ...(disabled ? [stmt(ctx.db, "DELETE FROM sessions WHERE user_id = ?", ctx.params.id)] : []),
    ]);
    await audit(ctx, disabled ? "admin.user_disabled" : "admin.user_enabled", { userId: adminId, entity: "user", entityId: ctx.params.id });
    return json({ ok: true });
  }));

  router.get("/api/admin/organisations", guard(async (ctx) => {
    const items = await all(ctx.db,
      `SELECT o.id, o.name, o.industry, o.created_at AS createdAt, u.email AS owner,
              (SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id) AS members,
              (SELECT plan_key FROM subscriptions s WHERE s.org_id = o.id AND s.status IN ('active', 'cancelled') ORDER BY s.created_at DESC LIMIT 1) AS plan,
              (SELECT COUNT(*) FROM processing_jobs j WHERE j.org_id = o.id) AS runs
       FROM organisations o JOIN users u ON u.id = o.owner_id ORDER BY o.created_at DESC LIMIT 500`);
    return json({ items });
  }));

  // Manual activation, for Enterprise contracts and EFT payments.
  router.post("/api/admin/organisations/:id/plan", guard(async (ctx, adminId) => {
    const input = await body(ctx);
    const planKey = oneOf(input.plan, ["free", "starter", "business", "professional", "enterprise"] as const, "plan");
    const months = int(input.months ?? 1, "Months", { min: 1, max: 36 });
    const amount = int(input.amountCents ?? planByKey(planKey).priceCents ?? 0, "Amount", { max: 100_000_000 });
    if (!(await first(ctx.db, "SELECT id FROM organisations WHERE id = ?", ctx.params.id))) throw new HttpError(404, "Workspace not found.");
    const active = await all<SubscriptionRow>(ctx.db, "SELECT * FROM subscriptions WHERE org_id = ? AND status IN ('active', 'past_due', 'cancelled')", ctx.params.id);
    if (active.some((s) => s.provider === "payfast" && (s.status === "active" || s.status === "past_due"))) {
      throw new HttpError(409, "This workspace has a live card subscription. Cancel it first so the customer is not charged twice.");
    }
    const now = Date.now();
    const statements = [stmt(ctx.db, "UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE org_id = ? AND status IN ('active', 'past_due', 'cancelled')", now, ctx.params.id)];
    if (planKey !== "free") {
      statements.push(stmt(ctx.db,
        "INSERT INTO subscriptions (id, org_id, plan_key, status, provider, m_payment_id, amount_cents, current_period_start, current_period_end, created_at, updated_at) VALUES (?, ?, ?, 'active', 'manual', ?, ?, ?, ?, ?, ?)",
        newId("sub"), ctx.params.id, planKey, `manual-${randomToken(12)}`, amount, now, addMonths(now, months), now, now));
    }
    await ctx.db.batch(statements);
    await audit(ctx, "admin.plan_set", { userId: adminId, orgId: ctx.params.id, detail: { plan: planKey, months, amount } });
    return json({ ok: true });
  }));

  router.get("/api/admin/subscriptions", guard(async (ctx) => {
    const items = await all(ctx.db,
      "SELECT s.id, s.org_id AS orgId, o.name AS organisation, s.plan_key AS plan, s.status, s.provider, s.amount_cents AS amountCents, s.current_period_end AS periodEnd, s.created_at AS createdAt FROM subscriptions s JOIN organisations o ON o.id = s.org_id ORDER BY s.created_at DESC LIMIT 300");
    return json({ items });
  }));

  router.post("/api/admin/billing-checks", guard(async (ctx) => {
    const overdue = await all<SubscriptionRow>(ctx.db, "SELECT * FROM subscriptions WHERE status = 'active' AND provider = 'payfast' AND current_period_end < ?", Date.now() - GRACE_MS);
    for (const sub of overdue) await markPastDue(ctx, sub);
    await run(ctx.db, "UPDATE subscriptions SET status = 'expired', updated_at = ?1 WHERE status = 'cancelled' AND current_period_end < ?1", Date.now());
    await run(ctx.db, "DELETE FROM sessions WHERE expires_at < ?", Date.now());
    await run(ctx.db, "DELETE FROM rate_limits WHERE reset_at < ?", Date.now());
    return json({ markedPastDue: overdue.length });
  }));

  router.get("/api/admin/payments", guard(async (ctx) => {
    const items = await all(ctx.db,
      "SELECT p.id, o.name AS organisation, p.status, p.amount_cents AS amountCents, p.provider_payment_id AS reference, p.created_at AS createdAt, i.number AS invoice FROM payment_events p LEFT JOIN organisations o ON o.id = p.org_id LEFT JOIN invoices i ON (i.subscription_id = p.subscription_id OR i.purchase_id = p.purchase_id) AND ABS(i.issued_at - p.created_at) < 60000 ORDER BY p.created_at DESC LIMIT 300");
    return json({ items });
  }));

  // Sales pipeline
  router.get("/api/admin/enquiries", guard(async (ctx) => {
    const items = await all(ctx.db, "SELECT * FROM sales_enquiries ORDER BY updated_at DESC LIMIT 500");
    return json({ items });
  }));

  router.get("/api/admin/enquiries/:id/events", guard(async (ctx) => {
    const items = await all(ctx.db, "SELECT e.detail, e.created_at AS createdAt, u.name AS author FROM enquiry_events e LEFT JOIN users u ON u.id = e.user_id WHERE e.enquiry_id = ? ORDER BY e.created_at DESC", ctx.params.id);
    return json({ items });
  }));

  router.patch("/api/admin/enquiries/:id", guard(async (ctx, adminId) => {
    const input = await body(ctx);
    const row = await first<{ stage: string; notes: string; value_cents: number | null }>(ctx.db, "SELECT stage, notes, value_cents FROM sales_enquiries WHERE id = ?", ctx.params.id);
    if (!row) throw new HttpError(404, "Enquiry not found.");
    const stage = input.stage === undefined ? row.stage : oneOf(input.stage, ENQUIRY_STAGES, "stage");
    const notes = input.notes === undefined ? row.notes : text(input.notes, "Notes", { max: 8000, optional: true });
    const value = input.valueCents === undefined ? row.value_cents : input.valueCents === null ? null : int(input.valueCents, "Value", { max: 10_000_000_000 });
    const events: string[] = [];
    if (stage !== row.stage) events.push(`Stage changed from ${row.stage} to ${stage}`);
    if (notes !== row.notes) events.push("Notes updated");
    if (value !== row.value_cents) events.push("Value updated");
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "UPDATE sales_enquiries SET stage = ?, notes = ?, value_cents = ?, updated_at = ? WHERE id = ?", stage, notes, value, now, ctx.params.id),
      ...events.map((detail) => stmt(ctx.db, "INSERT INTO enquiry_events (id, enquiry_id, user_id, detail, created_at) VALUES (?, ?, ?, ?, ?)", newId("evt"), ctx.params.id, adminId, detail, now)),
    ]);
    return json({ ok: true });
  }));

  // Support desk
  router.get("/api/admin/support", guard(async (ctx) => {
    const items = await all(ctx.db,
      "SELECT t.id, t.subject, t.status, t.category, t.priority, t.created_at AS createdAt, t.updated_at AS updatedAt, u.email, u.name FROM support_tickets t JOIN users u ON u.id = t.user_id ORDER BY (t.status = 'open') DESC, (t.priority = 'priority') DESC, t.updated_at DESC LIMIT 300");
    return json({ items });
  }));

  router.get("/api/admin/support/:id", guard(async (ctx) => {
    const messages = await all(ctx.db, "SELECT from_staff AS fromStaff, body, created_at AS createdAt FROM support_messages WHERE ticket_id = ? ORDER BY created_at", ctx.params.id);
    return json({ messages });
  }));

  router.post("/api/admin/support/:id/messages", guard(async (ctx, adminId) => {
    const input = await body(ctx);
    const message = text(input.message, "Message", { max: 5000 });
    const status = oneOf(input.status ?? "pending", ["open", "pending", "resolved", "closed"] as const, "status");
    const ticket = await first<{ subject: string; email: string }>(ctx.db, "SELECT t.subject, u.email FROM support_tickets t JOIN users u ON u.id = t.user_id WHERE t.id = ?", ctx.params.id);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "INSERT INTO support_messages (id, ticket_id, author_id, from_staff, body, created_at) VALUES (?, ?, ?, 1, ?, ?)", newId("msg"), ctx.params.id, adminId, message, now),
      stmt(ctx.db, "UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?", status, now, ctx.params.id),
    ]);
    queueEmail(ctx, ticket.email, "support_reply", { subject: ticket.subject, url: `${appOrigin(ctx)}/app/support` });
    return json({ ok: true }, 201);
  }));

  router.get("/api/admin/products", guard(async (ctx) => {
    return json({ items: await all(ctx.db, "SELECT id, slug, name, kind, price_cents AS priceCents, active, (SELECT COUNT(*) FROM template_downloads d WHERE d.template_slug = products.slug) AS downloads, (SELECT COUNT(*) FROM purchases p WHERE p.product_id = products.id AND p.status = 'paid') AS sales FROM products ORDER BY name") });
  }));

  router.patch("/api/admin/products/:id", guard(async (ctx, adminId) => {
    const input = await body(ctx);
    const price = int(input.priceCents, "Price", { max: 10_000_000 });
    if (price > 0 && price < 500) throw new HttpError(400, "PayFast's minimum charge is R5.00.");
    await run(ctx.db, "UPDATE products SET price_cents = ?, active = ?, updated_at = ? WHERE id = ?", price, input.active === false ? 0 : 1, Date.now(), ctx.params.id);
    await audit(ctx, "admin.product_updated", { userId: adminId, entity: "product", entityId: ctx.params.id, detail: { price, active: input.active !== false } });
    return json({ ok: true });
  }));

  router.get("/api/admin/audit", guard(async (ctx) => {
    const items = await all(ctx.db, "SELECT a.id, a.action, a.entity, a.entity_id AS entityId, a.detail, a.ip, a.created_at AS createdAt, u.email, o.name AS organisation FROM audit_events a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN organisations o ON o.id = a.org_id ORDER BY a.created_at DESC LIMIT 300");
    return json({ items });
  }));

  router.get("/api/admin/emails", guard(async (ctx) => {
    const items = await all(ctx.db, "SELECT id, to_email AS toEmail, template, subject, status, error, created_at AS createdAt FROM email_outbox ORDER BY created_at DESC LIMIT 200");
    return json({ items });
  }));
}
