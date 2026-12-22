/** Templates, support tickets, sales enquiries, team management and health. */
import { AUTOMATION_TYPES, BUDGETS, TIMELINES } from "../../shared/enquiry";
import { TEMPLATES, templateBySlug } from "../../shared/templates";
import { ENQUIRY_PLAN_KEYS, formatPlanPrice, planByKey } from "../../shared/plans";
import { all, email, first, HttpError, json, newId, oneOf, randomToken, run, sha256, stmt, text } from "../core";
import { appOrigin, audit, body, findAuth, rateLimit, requireAuth, Router, type Ctx } from "../http";
import { emailConfigured, queueEmail, supportAddress } from "../email";
import { payfastConfigured, payfastMode } from "../payfast";
import { orgPlan, requireUnder, usage } from "../plan";
import { buildTemplate } from "../templates";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

async function ownsTemplate(ctx: Ctx, orgId: string, productId: string) {
  return Boolean(await first(ctx.db, "SELECT id FROM purchases WHERE org_id = ? AND product_id = ? AND status = 'paid'", orgId, productId));
}

export function publicRoutes(router: Router) {
  router.get("/api/health", async (ctx) => json({
    ok: true,
    database: Boolean(ctx.env.DB),
    email: emailConfigured(ctx),
    payments: payfastConfigured(ctx.env) ? payfastMode(ctx.env) : null,
  }));

  router.get("/api/templates", async (ctx) => {
    const products = ctx.env.DB
      ? await all<{ id: string; slug: string; price_cents: number; active: number }>(ctx.db, "SELECT id, slug, price_cents, active FROM products WHERE kind = 'template'")
      : [];
    const auth = ctx.env.DB ? await findAuth(ctx) : null;
    const owned = auth ? await all<{ product_id: string }>(ctx.db, "SELECT product_id FROM purchases WHERE org_id = ? AND status = 'paid'", auth.org.id) : [];
    return json({
      items: TEMPLATES.map((t) => {
        const product = products.find((p) => p.slug === t.slug);
        return { slug: t.slug, priceCents: product?.price_cents ?? 0, active: product ? Boolean(product.active) : true, owned: owned.some((o) => o.product_id === product?.id) };
      }),
    });
  });

  router.get("/api/templates/:slug/download", async (ctx) => {
    const info = templateBySlug(ctx.params.slug);
    if (!info) throw new HttpError(404, "Template not found.");
    if (ctx.env.DB) {
      await rateLimit(ctx, `tpl:${ctx.ip}`, 60, 3600_000);
      const product = await first<{ id: string; price_cents: number; active: number }>(ctx.db, "SELECT id, price_cents, active FROM products WHERE slug = ?", info.slug);
      if (product && !product.active) throw new HttpError(404, "This template is not available.");
      const auth = await findAuth(ctx);
      if (product && product.price_cents > 0 && !(auth && (await ownsTemplate(ctx, auth.org.id, product.id)))) {
        throw new HttpError(402, "Buy this template to download it.", "purchase_required");
      }
      await run(ctx.db, "INSERT INTO template_downloads (id, template_slug, user_id, created_at) VALUES (?, ?, ?, ?)", newId("dl"), info.slug, auth?.user.id ?? null, Date.now());
    }
    return new Response(buildTemplate(info.slug)!, {
      headers: { "content-type": XLSX_TYPE, "content-disposition": `attachment; filename="marqclean-${info.slug}.xlsx"`, "cache-control": "private, max-age=300" },
    });
  });

  // Support
  const ticketFor = async (ctx: Ctx, userId: string) => {
    const t = await first<{ id: string; subject: string; status: string; category: string; priority: string; created_at: number }>(
      ctx.db, "SELECT id, subject, status, category, priority, created_at FROM support_tickets WHERE id = ? AND user_id = ?", ctx.params.id, userId);
    if (!t) throw new HttpError(404, "Ticket not found.");
    return t;
  };

  router.get("/api/support", async (ctx) => {
    const auth = await requireAuth(ctx);
    const items = await all(ctx.db, "SELECT id, subject, status, category, priority, created_at AS createdAt, updated_at AS updatedAt FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC", auth.user.id);
    return json({ items });
  });

  router.post("/api/support", async (ctx) => {
    const auth = await requireAuth(ctx);
    await rateLimit(ctx, `support:${auth.user.id}`, 10, 3600_000);
    const input = await body(ctx);
    const subject = text(input.subject, "Subject", { max: 160 });
    const message = text(input.message, "Message", { max: 5000 });
    const category = oneOf(input.category, ["billing", "technical", "account", "feature", "other"] as const, "category");
    const { plan } = await orgPlan(ctx, auth.org.id);
    const priority = plan.features.includes("prioritySupport") ? "priority" : "normal";
    const id = newId("sup");
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "INSERT INTO support_tickets (id, user_id, org_id, subject, category, priority, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)", id, auth.user.id, auth.org.id, subject, category, priority, now, now),
      stmt(ctx.db, "INSERT INTO support_messages (id, ticket_id, author_id, from_staff, body, created_at) VALUES (?, ?, ?, 0, ?, ?)", newId("msg"), id, auth.user.id, message, now),
    ]);
    const url = `${appOrigin(ctx)}/app/support`;
    queueEmail(ctx, auth.user.email, "support_ticket", { ticket: id.slice(-8), subject, url });
    queueEmail(ctx, supportAddress(ctx), "support_ticket", { ticket: id.slice(-8), subject: `[${priority}] ${subject} (${auth.user.email})`, url: `${appOrigin(ctx)}/admin/support` }, auth.user.email);
    return json({ id }, 201);
  });

  router.get("/api/support/:id", async (ctx) => {
    const auth = await requireAuth(ctx);
    const ticket = await ticketFor(ctx, auth.user.id);
    const messages = await all(ctx.db, "SELECT from_staff AS fromStaff, body, created_at AS createdAt FROM support_messages WHERE ticket_id = ? ORDER BY created_at", ticket.id);
    return json({ ticket, messages });
  });

  router.post("/api/support/:id/messages", async (ctx) => {
    const auth = await requireAuth(ctx);
    const ticket = await ticketFor(ctx, auth.user.id);
    await rateLimit(ctx, `support-reply:${auth.user.id}`, 30, 3600_000);
    const message = text((await body(ctx)).message, "Message", { max: 5000 });
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "INSERT INTO support_messages (id, ticket_id, author_id, from_staff, body, created_at) VALUES (?, ?, ?, 0, ?, ?)", newId("msg"), ticket.id, auth.user.id, message, now),
      stmt(ctx.db, "UPDATE support_tickets SET status = 'open', updated_at = ? WHERE id = ?", now, ticket.id),
    ]);
    return json({ ok: true }, 201);
  });

  router.patch("/api/support/:id", async (ctx) => {
    const auth = await requireAuth(ctx);
    const ticket = await ticketFor(ctx, auth.user.id);
    const status = oneOf((await body(ctx)).status, ["open", "closed"] as const, "status");
    await run(ctx.db, "UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?", status, Date.now(), ticket.id);
    return json({ ok: true });
  });

  // Plan requests from the pricing and contact pages. They join the same sales pipeline.
  router.post("/api/enquiries/plan", async (ctx) => {
    const input = await body(ctx);
    if (input.website) return json({ ok: true }, 201); // honeypot
    await rateLimit(ctx, `enquiry:${ctx.ip}`, 5, 3600_000);
    const plan = planByKey(oneOf(input.plan, ENQUIRY_PLAN_KEYS, "plan"));
    const data = {
      business: text(input.businessName, "Business name", { max: 160 }),
      person: text(input.contactPerson, "Your name", { max: 120 }),
      email: email(input.email),
      message: text(input.message, "Message", { max: 2000, optional: true }),
    };
    const price = plan.priceCents ? `${formatPlanPrice(plan.priceCents)} a month` : "Custom pricing";
    const id = newId("enq");
    const now = Date.now();
    await run(ctx.db,
      "INSERT INTO sales_enquiries (id, business_name, industry, contact_person, email, automation_type, current_process, business_problem, workload, desired_outcome, budget_range, timeline, created_at, updated_at) VALUES (?, ?, '', ?, ?, ?, '', ?, '', ?, ?, '', ?, ?)",
      id, data.business, data.person, data.email, `Plan request: ${plan.name}`, data.message, `Activate the ${plan.name} plan`, price, now, now);
    await audit(ctx, "enquiry.plan_requested", { entity: "enquiry", entityId: id, detail: plan.key });
    queueEmail(ctx, data.email, "plan_request_received", { name: data.person.split(" ")[0], business: data.business, plan: plan.name });
    queueEmail(ctx, supportAddress(ctx), "plan_request_notification", {
      business: data.business, name: data.person, email: data.email, plan: plan.name, price,
      message: data.message.slice(0, 500), url: `${appOrigin(ctx)}/admin/enquiries`,
    }, data.email);
    return json({ ok: true }, 201);
  });

  // Sales enquiries
  router.post("/api/enquiries", async (ctx) => {
    const input = await body(ctx);
    if (input.website) return json({ ok: true }, 201); // honeypot
    await rateLimit(ctx, `enquiry:${ctx.ip}`, 5, 3600_000);
    const data = {
      business: text(input.businessName, "Business name", { max: 160 }),
      industry: text(input.industry, "Industry", { max: 80 }),
      person: text(input.contactPerson, "Contact person", { max: 120 }),
      email: email(input.email),
      type: oneOf(input.automationType, AUTOMATION_TYPES, "automation type"),
      process: text(input.currentProcess, "Current process", { max: 4000 }),
      problem: text(input.businessProblem, "Business problem", { max: 4000 }),
      workload: text(input.workload, "Estimated workload", { max: 300 }),
      outcome: text(input.desiredOutcome, "Desired outcome", { max: 2000 }),
      budget: oneOf(input.budgetRange, BUDGETS, "budget range"),
      timeline: oneOf(input.timeline, TIMELINES, "timeline"),
    };
    const id = newId("enq");
    const now = Date.now();
    await run(ctx.db,
      "INSERT INTO sales_enquiries (id, business_name, industry, contact_person, email, automation_type, current_process, business_problem, workload, desired_outcome, budget_range, timeline, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id, data.business, data.industry, data.person, data.email, data.type, data.process, data.problem, data.workload, data.outcome, data.budget, data.timeline, now, now);
    await audit(ctx, "enquiry.created", { entity: "enquiry", entityId: id });
    queueEmail(ctx, data.email, "enquiry_received", { name: data.person.split(" ")[0], business: data.business });
    queueEmail(ctx, supportAddress(ctx), "enquiry_notification", {
      business: data.business, name: data.person, email: data.email, type: data.type, budget: data.budget, timeline: data.timeline,
      problem: data.problem.slice(0, 500), url: `${appOrigin(ctx)}/admin/enquiries`,
    }, data.email);
    return json({ ok: true }, 201);
  });

  // Workspace settings and team
  router.patch("/api/org", async (ctx) => {
    const auth = await requireAuth(ctx, "admin");
    const input = await body(ctx);
    const name = text(input.name, "Workspace name", { max: 120 });
    const industry = text(input.industry, "Industry", { max: 80, optional: true }) || null;
    const currency = text(input.currency, "Currency", { max: 3, min: 3 }).toUpperCase();
    await run(ctx.db, "UPDATE organisations SET name = ?, industry = ?, currency = ? WHERE id = ?", name, industry, currency, auth.org.id);
    return json({ ok: true });
  });

  router.get("/api/org/members", async (ctx) => {
    const auth = await requireAuth(ctx);
    const members = await all(ctx.db, "SELECT m.id, m.role, u.name, u.email, m.created_at AS joinedAt, u.id = ? AS isSelf FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? ORDER BY m.created_at", auth.user.id, auth.org.id);
    const invites = await all(ctx.db, "SELECT id, email, role, expires_at AS expiresAt FROM invitations WHERE org_id = ? AND accepted_at IS NULL AND expires_at > ?", auth.org.id, Date.now());
    return json({ members, invites });
  });

  router.post("/api/org/invites", async (ctx) => {
    const auth = await requireAuth(ctx, "admin");
    await rateLimit(ctx, `invite:${auth.org.id}`, 20, 86400_000);
    const input = await body(ctx);
    const address = email(input.email);
    const role = oneOf(input.role, ["admin", "member", "viewer"] as const, "role");
    const { plan } = await orgPlan(ctx, auth.org.id);
    const pending = await first<{ n: number }>(ctx.db, "SELECT COUNT(*) AS n FROM invitations WHERE org_id = ? AND accepted_at IS NULL AND expires_at > ?", auth.org.id, Date.now());
    requireUnder((await usage(ctx.db, auth.org.id)).members + (pending?.n ?? 0), plan.limits.members, "team members", plan);
    if (await first(ctx.db, "SELECT m.id FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND u.email = ?", auth.org.id, address)) {
      throw new HttpError(409, "That person is already a member.");
    }
    const token = randomToken();
    await ctx.db.batch([
      stmt(ctx.db, "DELETE FROM invitations WHERE org_id = ? AND email = ? AND accepted_at IS NULL", auth.org.id, address),
      stmt(ctx.db, "INSERT INTO invitations (id, org_id, email, role, token_hash, invited_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        newId("inv"), auth.org.id, address, role, await sha256(token), auth.user.id, Date.now() + 7 * 86400_000, Date.now()),
    ]);
    const url = `${appOrigin(ctx)}/invite/${token}`;
    queueEmail(ctx, address, "invitation", { inviter: auth.user.name, org: auth.org.name, role, url });
    await audit(ctx, "team.invited", { userId: auth.user.id, orgId: auth.org.id, detail: { email: address, role } });
    // The inviter can share the link directly, which also works before email is configured.
    return json({ url, emailed: emailConfigured(ctx) }, 201);
  });

  router.delete("/api/org/invites/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "admin");
    await run(ctx.db, "DELETE FROM invitations WHERE id = ? AND org_id = ?", ctx.params.id, auth.org.id);
    return json({ ok: true });
  });

  const invite = async (ctx: Ctx, token: unknown) => {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, "Invitation not found.");
    const row = await first<{ id: string; org_id: string; email: string; role: string; org: string }>(ctx.db,
      "SELECT i.id, i.org_id, i.email, i.role, o.name AS org FROM invitations i JOIN organisations o ON o.id = i.org_id WHERE i.token_hash = ? AND i.accepted_at IS NULL AND i.expires_at > ?",
      await sha256(token), Date.now());
    if (!row) throw new HttpError(404, "This invitation has expired or was already used.");
    return row;
  };

  router.post("/api/invites/info", async (ctx) => {
    const row = await invite(ctx, (await body(ctx)).token);
    return json({ org: row.org, email: row.email, role: row.role });
  });

  router.post("/api/invites/accept", async (ctx) => {
    const auth = await requireAuth(ctx);
    const row = await invite(ctx, (await body(ctx)).token);
    if (auth.user.email !== row.email) throw new HttpError(403, `Sign in with ${row.email} to accept this invitation.`);
    const { plan } = await orgPlan(ctx, row.org_id);
    const members = await first<{ n: number }>(ctx.db, "SELECT COUNT(*) AS n FROM memberships WHERE org_id = ?", row.org_id);
    requireUnder(members?.n ?? 0, planByKey(plan.key).limits.members, "team members", plan);
    await ctx.db.batch([
      stmt(ctx.db, "INSERT OR IGNORE INTO memberships (id, org_id, user_id, role, created_at) VALUES (?, ?, ?, ?, ?)", newId("mem"), row.org_id, auth.user.id, row.role, Date.now()),
      stmt(ctx.db, "UPDATE invitations SET accepted_at = ? WHERE id = ?", Date.now(), row.id),
      stmt(ctx.db, "UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?", Date.now(), auth.user.id),
      stmt(ctx.db, "UPDATE sessions SET org_id = ? WHERE id = ?", row.org_id, auth.sessionId),
    ]);
    await audit(ctx, "team.joined", { userId: auth.user.id, orgId: row.org_id });
    return json({ ok: true });
  });

  router.patch("/api/org/members/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "owner");
    const role = oneOf((await body(ctx)).role, ["admin", "member", "viewer"] as const, "role");
    await run(ctx.db, "UPDATE memberships SET role = ? WHERE id = ? AND org_id = ? AND role != 'owner'", role, ctx.params.id, auth.org.id);
    await audit(ctx, "team.role_changed", { userId: auth.user.id, orgId: auth.org.id, entity: "membership", entityId: ctx.params.id, detail: { role } });
    return json({ ok: true });
  });

  router.delete("/api/org/members/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "admin");
    const member = await first<{ user_id: string; role: string }>(ctx.db, "SELECT user_id, role FROM memberships WHERE id = ? AND org_id = ?", ctx.params.id, auth.org.id);
    if (!member) throw new HttpError(404, "Member not found.");
    if (member.role === "owner") throw new HttpError(403, "The owner cannot be removed.");
    await ctx.db.batch([
      stmt(ctx.db, "DELETE FROM memberships WHERE id = ?", ctx.params.id),
      stmt(ctx.db, "UPDATE sessions SET org_id = NULL WHERE user_id = ? AND org_id = ?", member.user_id, auth.org.id),
    ]);
    await audit(ctx, "team.removed", { userId: auth.user.id, orgId: auth.org.id, entity: "user", entityId: member.user_id });
    return json({ ok: true });
  });
}
