/** Which plan an organisation is entitled to right now, and its usage. */
import { planByKey, type Feature, type Plan } from "../shared/plans";
import { all, first, HttpError, run, type DB } from "./core";
import { appOrigin, audit, type Ctx } from "./http";
import { queueEmail } from "./email";

/** Renewal charges can take a few days to confirm before access is paused. */
export const GRACE_MS = 3 * 86400_000;

export type SubscriptionRow = {
  id: string;
  org_id: string;
  plan_key: string;
  status: "pending" | "active" | "past_due" | "cancelled" | "expired";
  provider: "payfast" | "manual";
  provider_token: string | null;
  m_payment_id: string;
  amount_cents: number;
  current_period_start: number | null;
  current_period_end: number | null;
  cancel_at_period_end: number;
  failed_notice_at: number | null;
  created_at: number;
  updated_at: number;
};

export function isEntitled(sub: Pick<SubscriptionRow, "status" | "current_period_end" | "provider">, now = Date.now()) {
  const end = sub.current_period_end ?? 0;
  if (sub.status === "active") return sub.provider === "manual" ? !sub.current_period_end || end > now : end + GRACE_MS > now;
  if (sub.status === "cancelled") return end > now;
  return false;
}

export async function currentSubscription(db: DB, orgId: string) {
  const subs = await all<SubscriptionRow>(
    db,
    "SELECT * FROM subscriptions WHERE org_id = ? AND status IN ('active', 'past_due', 'cancelled') ORDER BY created_at DESC LIMIT 10",
    orgId,
  );
  return subs.find((s) => isEntitled(s)) ?? subs.find((s) => s.status === "active" || s.status === "past_due") ?? null;
}

/**
 * Resolve the effective plan. Subscriptions whose renewal never arrived are
 * marked past due here (Pages Functions have no cron) and notified once.
 */
export async function orgPlan(ctx: Ctx, orgId: string): Promise<{ plan: Plan; subscription: SubscriptionRow | null }> {
  const sub = await currentSubscription(ctx.db, orgId);
  if (!sub) return { plan: planByKey("free"), subscription: null };
  const entitled = isEntitled(sub);
  if (!entitled && sub.status === "active" && sub.provider === "payfast") await markPastDue(ctx, sub);
  return { plan: planByKey(entitled ? sub.plan_key : "free"), subscription: sub };
}

export async function markPastDue(ctx: Ctx, sub: SubscriptionRow) {
  const now = Date.now();
  await run(ctx.db, "UPDATE subscriptions SET status = 'past_due', updated_at = ? WHERE id = ? AND status = 'active'", now, sub.id);
  sub.status = "past_due";
  await audit(ctx, "subscription.past_due", { orgId: sub.org_id, entity: "subscription", entityId: sub.id });
  if (!sub.failed_notice_at) {
    await run(ctx.db, "UPDATE subscriptions SET failed_notice_at = ? WHERE id = ?", now, sub.id);
    const owner = await first<{ email: string }>(ctx.db, "SELECT u.email FROM organisations o JOIN users u ON u.id = o.owner_id WHERE o.id = ?", sub.org_id);
    if (owner) queueEmail(ctx, owner.email, "payment_failed", { plan: planByKey(sub.plan_key).name, url: `${appOrigin(ctx)}/app/billing` });
  }
}

export function requireFeature(plan: Plan, feature: Feature) {
  if (!plan.features.includes(feature)) throw new HttpError(402, `Your ${plan.name} plan does not include this. Upgrade to continue.`, "upgrade_required");
}

export function requireUnder(count: number, limit: number, what: string, plan: Plan) {
  if (count >= limit) throw new HttpError(402, `Your ${plan.name} plan allows ${limit.toLocaleString("en-ZA")} ${what}. Upgrade to add more.`, "upgrade_required");
}

/** What counts against plan limits. Demo data loaded from sample.ts does not. */
export async function usage(db: DB, orgId: string) {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const row = await first<{ runs: number; reports: number; trackers: number; members: number; projects: number }>(
    db,
    `SELECT
       (SELECT COUNT(*) FROM processing_jobs WHERE org_id = ?1 AND created_at >= ?2) AS runs,
       (SELECT COUNT(*) FROM reports WHERE org_id = ?1 AND job_id IS NOT NULL) AS reports,
       (SELECT COUNT(*) FROM trackers WHERE org_id = ?1 AND COALESCE(template_key, '') != 'sample') AS trackers,
       (SELECT COUNT(*) FROM memberships WHERE org_id = ?1) AS members,
       (SELECT COUNT(*) FROM records WHERE org_id = ?1 AND type = 'project' AND is_sample = 0) AS projects`,
    orgId, monthStart.getTime(),
  );
  return row ?? { runs: 0, reports: 0, trackers: 0, members: 0, projects: 0 };
}
