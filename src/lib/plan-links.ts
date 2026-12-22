/** Where plan buttons lead, so every pricing surface routes the same way. */
import { PAID_PLAN_KEYS, planByKey, type Plan, type PlanKey } from "../../shared/plans";

export type EnquiryPlanKey = Exclude<PlanKey, "free">;

export const checkoutPath = (plan: PlanKey) => `/app/subscription?plan=${plan}`;
export const enquiryPath = (plan: EnquiryPlanKey) => `/contact?plan=${plan}`;
export const signupPath = (next: string) => `/signup?next=${encodeURIComponent(next)}`;

export const isPaidPlanKey = (value: unknown): value is Exclude<EnquiryPlanKey, "enterprise"> =>
  PAID_PLAN_KEYS.includes(value as PlanKey);

export const isEnquiryPlanKey = (value: unknown): value is EnquiryPlanKey => value === "enterprise" || isPaidPlanKey(value);

/** The paid plan a sign-up or sign-in is heading to, read from its ?next= path. */
export function planFromNext(next: string): Plan | null {
  const key = /^\/app\/subscription\?plan=([a-z]+)$/.exec(next)?.[1];
  return isPaidPlanKey(key) ? planByKey(key) : null;
}

const RANK: Record<PlanKey, number> = { free: 0, starter: 1, business: 2, professional: 3, enterprise: 4 };

/** "Upgrade to" or "Switch to", depending on which way the change goes. */
export const changeVerb = (from: PlanKey, to: PlanKey) => (RANK[to] > RANK[from] ? "Upgrade to" : "Switch to");

export type PlanContext = {
  signedIn: boolean;
  /** False when this deployment has no database, so there are no accounts. */
  backend: boolean;
  /** The workspace's plan, when signed in. */
  current?: PlanKey;
  /** The current subscription was cancelled and runs out at the period end. */
  cancelled?: boolean;
};

export type PlanAction = { label: string; path: string };

export function planAction(plan: Plan, { signedIn, backend, current, cancelled }: PlanContext): PlanAction {
  const key = plan.key;
  if (current === key) {
    if (key === "free") return { label: "Open dashboard", path: "/app" };
    if (cancelled && isPaidPlanKey(key)) return { label: `Resubscribe to ${plan.name}`, path: checkoutPath(key) };
    return { label: "Manage billing", path: "/app/billing" };
  }
  if (key === "enterprise") return { label: "Contact sales", path: enquiryPath(key) };
  if (!backend) return key === "free" ? { label: "Start free", path: "/data-cleaner" } : { label: "Ask about this plan", path: enquiryPath(key) };
  if (key === "free") {
    if (!signedIn) return { label: "Start free", path: "/signup" };
    // Moving down to Free is a cancellation, which lives on Billing.
    return current && current !== "free" ? { label: "Move to Free", path: "/app/billing" } : { label: "Open dashboard", path: "/app" };
  }
  const target = checkoutPath(key);
  if (!signedIn) return { label: `Choose ${plan.name}`, path: signupPath(target) };
  return { label: `${changeVerb(current ?? "free", key)} ${plan.name}`, path: target };
}
