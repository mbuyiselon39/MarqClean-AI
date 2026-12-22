import { PAID_PLAN_KEYS, planByKey } from "../../shared/plans";
import { all, first, HttpError, json, newId, oneOf, randomToken, run, stmt, text } from "../core";
import { appOrigin, audit, body, requireAuth, Router, type Auth, type Ctx } from "../http";
import { queueEmail } from "../email";
import { cancelPayfastSubscription, checkoutFields, payfastConfigured, payfastMode, processUrl, verifyItn } from "../payfast";
import { currentSubscription, orgPlan, type SubscriptionRow } from "../plan";

const rand = (amountCents: number) => `R${(amountCents / 100).toFixed(2)}`;

export function addMonths(timestamp: number, months: number) {
  const d = new Date(timestamp);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}

export async function cancelAtProvider(ctx: Ctx, token: string) {
  if (!payfastConfigured(ctx.env)) throw new HttpError(503, "Payments are not configured, so the card subscription cannot be cancelled here. Contact support.");
  await cancelPayfastSubscription(ctx.env, token);
}

function buyer(auth: Auth) {
  const [firstName, ...rest] = auth.user.name.split(/\s+/);
  return { name_first: firstName.slice(0, 100), name_last: rest.join(" ").slice(0, 100), email_address: auth.user.email };
}

function checkout(ctx: Ctx, values: Record<string, string>) {
  const origin = appOrigin(ctx);
  return json({
    action: processUrl(ctx.env),
    mode: payfastMode(ctx.env),
    fields: checkoutFields(ctx.env, {
      return_url: `${origin}/app/billing?payment=success`,
      cancel_url: `${origin}/app/billing?payment=cancelled`,
      notify_url: `${origin}/api/billing/payfast/itn`,
      ...values,
    }),
  });
}

async function createInvoice(ctx: Ctx, orgId: string, description: string, amountCents: number, ref: { subscriptionId?: string; purchaseId?: string }) {
  const id = newId("inv");
  const row = await first<{ seq: number }>(
    ctx.db,
    "INSERT INTO invoices (id, org_id, subscription_id, purchase_id, description, amount_cents, issued_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING seq",
    id, orgId, ref.subscriptionId ?? null, ref.purchaseId ?? null, description, amountCents, Date.now());
  const number = `MQ-${new Date().getUTCFullYear()}-${String(row!.seq).padStart(6, "0")}`;
  await run(ctx.db, "UPDATE invoices SET number = ? WHERE id = ?", number, id);
  return number;
}

const ownerEmail = async (ctx: Ctx, orgId: string) =>
  (await first<{ email: string }>(ctx.db, "SELECT u.email FROM organisations o JOIN users u ON u.id = o.owner_id WHERE o.id = ?", orgId))?.email;

/** Apply a verified ITN. Safe to call again with the same payment id. */
export async function applyItn(ctx: Ctx, data: Map<string, string>) {
  const mPaymentId = data.get("m_payment_id") ?? "";
  const status = data.get("payment_status") ?? "";
  const pfPaymentId = data.get("pf_payment_id") || null;
  const amountCents = Math.round(Number(data.get("amount_gross") ?? "0") * 100);
  if (pfPaymentId && (await first(ctx.db, "SELECT id FROM payment_events WHERE provider_payment_id = ?", pfPaymentId))) return "duplicate";

  const sub = await first<SubscriptionRow>(ctx.db, "SELECT * FROM subscriptions WHERE m_payment_id = ?", mPaymentId);
  const purchase = sub ? null : await first<{ id: string; org_id: string; status: string; amount_cents: number; name: string }>(
    ctx.db, "SELECT p.id, p.org_id, p.status, p.amount_cents, pr.name FROM purchases p JOIN products pr ON pr.id = p.product_id WHERE p.m_payment_id = ?", mPaymentId);
  if (!sub && !purchase) throw new HttpError(404, "Unknown payment reference.");
  const orgId = sub?.org_id ?? purchase!.org_id;
  const expected = sub?.amount_cents ?? purchase!.amount_cents;
  if (status === "COMPLETE" && amountCents !== expected) throw new HttpError(400, "Amount does not match the order.");

  await run(ctx.db,
    "INSERT INTO payment_events (id, org_id, subscription_id, purchase_id, provider, provider_payment_id, m_payment_id, status, amount_cents, detail, created_at) VALUES (?, ?, ?, ?, 'payfast', ?, ?, ?, ?, ?, ?)",
    newId("pay"), orgId, sub?.id ?? null, purchase?.id ?? null, pfPaymentId, mPaymentId, status, amountCents,
    JSON.stringify({ item: data.get("item_name"), fee: data.get("amount_fee"), net: data.get("amount_net") }), Date.now());

  const now = Date.now();
  const to = await ownerEmail(ctx, orgId);
  const billingUrl = `${appOrigin(ctx)}/app/billing`;

  if (sub) {
    const plan = planByKey(sub.plan_key);
    if (status === "COMPLETE") {
      const firstPayment = sub.status === "pending";
      const base = firstPayment || !sub.current_period_end || sub.current_period_end < now ? now : sub.current_period_end;
      const periodEnd = addMonths(base, 1);
      const nextStatus = sub.status === "cancelled" ? "cancelled" : "active";
      await run(ctx.db,
        "UPDATE subscriptions SET status = ?, provider_token = COALESCE(?, provider_token), current_period_start = ?, current_period_end = ?, failed_notice_at = NULL, updated_at = ? WHERE id = ?",
        nextStatus, data.get("token") || null, base, periodEnd, now, sub.id);
      if (firstPayment) await replaceOtherSubscriptions(ctx, orgId, sub.id);
      const invoice = await createInvoice(ctx, orgId, `MarqClean AI ${plan.name} plan (monthly)`, amountCents, { subscriptionId: sub.id });
      if (to) queueEmail(ctx, to, firstPayment ? "payment_confirmation" : "renewal", {
        plan: `${plan.name} plan`, amount: rand(amountCents), invoice, url: billingUrl, until: new Date(periodEnd).toISOString().slice(0, 10),
      });
      await audit(ctx, firstPayment ? "subscription.activated" : "subscription.renewed", { orgId, entity: "subscription", entityId: sub.id });
    } else if (status === "CANCELLED" && (sub.status === "active" || sub.status === "past_due")) {
      await run(ctx.db, "UPDATE subscriptions SET status = 'cancelled', cancel_at_period_end = 1, updated_at = ? WHERE id = ?", now, sub.id);
      if (to) queueEmail(ctx, to, "cancellation", { plan: plan.name, url: `${appOrigin(ctx)}/app/subscription`, until: new Date(sub.current_period_end ?? now).toISOString().slice(0, 10) });
      await audit(ctx, "subscription.cancelled_by_provider", { orgId, entity: "subscription", entityId: sub.id });
    }
  } else if (purchase) {
    if (status === "COMPLETE" && purchase.status !== "paid") {
      await run(ctx.db, "UPDATE purchases SET status = 'paid', paid_at = ? WHERE id = ?", now, purchase.id);
      const invoice = await createInvoice(ctx, orgId, purchase.name, amountCents, { purchaseId: purchase.id });
      if (to) queueEmail(ctx, to, "payment_confirmation", { plan: purchase.name, amount: rand(amountCents), invoice, url: billingUrl });
      await audit(ctx, "purchase.paid", { orgId, entity: "purchase", entityId: purchase.id });
    } else if (status === "CANCELLED" && purchase.status === "pending") {
      await run(ctx.db, "UPDATE purchases SET status = 'cancelled' WHERE id = ?", purchase.id);
    }
  }
  return "applied";
}

/** After a new plan is paid for, stop the previous card subscriptions. */
async function replaceOtherSubscriptions(ctx: Ctx, orgId: string, keepId: string) {
  const others = await all<SubscriptionRow>(ctx.db, "SELECT * FROM subscriptions WHERE org_id = ? AND id != ? AND status IN ('active', 'past_due', 'cancelled')", orgId, keepId);
  for (const other of others) {
    if (other.status !== "cancelled" && other.provider === "payfast" && other.provider_token) {
      try {
        await cancelAtProvider(ctx, other.provider_token);
      } catch {
        await audit(ctx, "subscription.cancel_failed", { orgId, entity: "subscription", entityId: other.id });
        continue;
      }
    }
    await run(ctx.db, "UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE id = ?", Date.now(), other.id);
  }
}

export function billingRoutes(router: Router) {
  router.get("/api/billing", async (ctx) => {
    const auth = await requireAuth(ctx);
    const { plan, subscription } = await orgPlan(ctx, auth.org.id);
    const manage = auth.role === "owner" || auth.role === "admin";
    return json({
      plan: plan.key,
      subscription,
      paymentsMode: payfastConfigured(ctx.env) ? payfastMode(ctx.env) : null,
      invoices: manage ? await all(ctx.db, "SELECT number, description, amount_cents, currency, status, issued_at FROM invoices WHERE org_id = ? ORDER BY seq DESC LIMIT 100", auth.org.id) : [],
      payments: manage ? await all(ctx.db, "SELECT status, amount_cents, created_at, provider_payment_id FROM payment_events WHERE org_id = ? ORDER BY created_at DESC LIMIT 50", auth.org.id) : [],
    });
  });

  router.post("/api/billing/checkout", async (ctx) => {
    const auth = await requireAuth(ctx, "admin");
    const input = await body(ctx);
    const planKey = oneOf(input.plan, PAID_PLAN_KEYS, "plan");
    if (!payfastConfigured(ctx.env)) throw new HttpError(503, "Online payments are not set up yet. Contact us to activate your plan.", "payments_unavailable");
    const current = await currentSubscription(ctx.db, auth.org.id);
    if (current && current.status === "active" && current.plan_key === planKey) throw new HttpError(409, "You are already on this plan.");
    const plan = planByKey(planKey);
    const id = newId("sub");
    const mPaymentId = `sub-${randomToken(12)}`;
    const now = Date.now();
    await ctx.db.batch([
      stmt(ctx.db, "DELETE FROM subscriptions WHERE org_id = ? AND status = 'pending' AND created_at < ?", auth.org.id, now - 3600_000),
      stmt(ctx.db, "INSERT INTO subscriptions (id, org_id, plan_key, status, provider, m_payment_id, amount_cents, created_at, updated_at) VALUES (?, ?, ?, 'pending', 'payfast', ?, ?, ?, ?)",
        id, auth.org.id, planKey, mPaymentId, plan.priceCents, now, now),
    ]);
    await audit(ctx, "billing.checkout_started", { userId: auth.user.id, orgId: auth.org.id, entity: "subscription", entityId: id });
    const amount = (plan.priceCents! / 100).toFixed(2);
    return checkout(ctx, {
      ...buyer(auth),
      m_payment_id: mPaymentId,
      amount,
      item_name: `MarqClean AI ${plan.name}`,
      item_description: "Monthly subscription",
      custom_str1: "subscription",
      subscription_type: "1",
      recurring_amount: amount,
      frequency: "3",
      cycles: "0",
    });
  });

  router.post("/api/billing/purchase", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const input = await body(ctx);
    const slug = text(input.slug, "Product", { max: 80 });
    const product = await first<{ id: string; name: string; price_cents: number }>(ctx.db, "SELECT id, name, price_cents FROM products WHERE slug = ? AND active = 1", slug);
    if (!product || product.price_cents <= 0) throw new HttpError(404, "This item is not for sale.");
    if (!payfastConfigured(ctx.env)) throw new HttpError(503, "Online payments are not set up yet. Contact us to buy this template.", "payments_unavailable");
    const id = newId("pur");
    const mPaymentId = `pur-${randomToken(12)}`;
    await run(ctx.db, "INSERT INTO purchases (id, user_id, org_id, product_id, status, m_payment_id, amount_cents, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)",
      id, auth.user.id, auth.org.id, product.id, mPaymentId, product.price_cents, Date.now());
    return checkout(ctx, { ...buyer(auth), m_payment_id: mPaymentId, amount: (product.price_cents / 100).toFixed(2), item_name: product.name.slice(0, 100), custom_str1: "purchase" });
  });

  router.post("/api/billing/cancel", async (ctx) => {
    const auth = await requireAuth(ctx, "admin");
    const sub = await currentSubscription(ctx.db, auth.org.id);
    if (!sub || sub.status === "cancelled") throw new HttpError(409, "There is no active subscription to cancel.");
    if (sub.provider === "payfast" && sub.provider_token) await cancelAtProvider(ctx, sub.provider_token);
    const now = Date.now();
    await run(ctx.db, "UPDATE subscriptions SET status = 'cancelled', cancel_at_period_end = 1, updated_at = ? WHERE id = ?", now, sub.id);
    await audit(ctx, "subscription.cancelled", { userId: auth.user.id, orgId: auth.org.id, entity: "subscription", entityId: sub.id });
    const until = new Date(sub.current_period_end ?? now).toISOString().slice(0, 10);
    const to = await ownerEmail(ctx, auth.org.id);
    if (to) queueEmail(ctx, to, "cancellation", { plan: planByKey(sub.plan_key).name, url: `${appOrigin(ctx)}/app/subscription`, until });
    return json({ ok: true, until });
  });

  router.post("/api/billing/payfast/itn", async (ctx) => {
    if (!payfastConfigured(ctx.env)) throw new HttpError(503, "Payments are not configured.");
    const raw = await ctx.request.text();
    if (raw.length > 20_000) throw new HttpError(413, "Too large.");
    const params = [...new URLSearchParams(raw)] as [string, string][];
    await verifyItn(ctx.env, params, ctx.ip);
    await applyItn(ctx, new Map(params));
    return new Response("OK", { status: 200 });
  });
}
