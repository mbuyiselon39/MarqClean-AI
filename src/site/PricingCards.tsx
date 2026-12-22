import { Check } from "lucide-react";
import { formatPlanPrice, PLANS, planByKey, type Plan, type PlanKey } from "../../shared/plans";
import { checkoutPath, planAction, type PlanContext } from "../lib/plan-links";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";

const BUILDS_ON: Partial<Record<PlanKey, PlanKey>> = { business: "starter", professional: "business" };
const RECOMMENDED: PlanKey = "business";

/**
 * The plan cards on the landing page, pricing page and subscription page.
 * With `onSelect`, choosing a paid plan calls it instead of leaving the page.
 * `compact` drops the feature lists, for the landing page.
 */
export default function PricingCards({ onSelect, compact }: { onSelect?: (plan: PlanKey) => void; compact?: boolean }) {
  const { user, backend, me } = useSession();
  const context: PlanContext = {
    signedIn: Boolean(user),
    backend,
    current: user ? me?.plan : undefined,
    cancelled: me?.subscription?.status === "cancelled",
  };

  const button = (plan: Plan, className: string) => {
    const action = planAction(plan, context);
    return (
      <Link
        to={action.path}
        className={`btn w-full !whitespace-normal py-2 text-center ${className}`}
        onClick={(event) => {
          if (onSelect && action.path === checkoutPath(plan.key)) {
            event.preventDefault();
            onSelect(plan.key);
          }
        }}
      >
        {action.label}
      </Link>
    );
  };

  const badge = (plan: Plan) =>
    context.current === plan.key ? <span className="badge badge-green">Current plan</span> : plan.key === RECOMMENDED ? <span className="badge badge-blue">Recommended</span> : null;

  const enterprise = planByKey("enterprise");

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.filter((plan) => plan.key !== "enterprise").map((plan) => {
          const featured = plan.key === RECOMMENDED;
          const below = BUILDS_ON[plan.key];
          return (
            <article key={plan.key} className={`card relative flex flex-col p-5 ${featured ? "!border-accent shadow-3" : ""}`} aria-labelledby={`plan-${plan.key}`}>
              {featured ? <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 rounded-t-lg bg-accent" /> : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={`plan-${plan.key}`} className="text-base font-semibold">{plan.name}</h3>
                {badge(plan)}
              </div>
              <p className="mt-3">
                <span className="text-3xl font-bold tabular-nums">{formatPlanPrice(plan.priceCents)}</span>
                {plan.priceCents ? <span className="text-sm text-ink-3"> /month</span> : null}
              </p>
              <p className={`mt-2 text-sm text-ink-3 ${compact ? "flex-1" : "lg:min-h-[3lh]"}`}>{plan.summary}</p>
              <div className="mt-4">{button(plan, featured ? "btn-primary" : "btn-secondary")}</div>
              {compact ? null : (
                <>
                  <p className="mt-5 border-t border-line pt-4 text-xs font-semibold uppercase tracking-wide text-ink-3">
                    {below ? `Everything in ${planByKey(below).name}, plus` : "Includes"}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {plan.highlights.map((item) => (
                      <li key={item} className="flex gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          );
        })}
      </div>
      <article className="card flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between" aria-labelledby="plan-enterprise">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="plan-enterprise" className="text-base font-semibold">{enterprise.name}</h3>
            <span className="text-sm text-ink-3">{formatPlanPrice(enterprise.priceCents)} pricing</span>
            {badge(enterprise)}
          </div>
          <p className="mt-1 text-sm text-ink-3">{enterprise.summary}</p>
          {compact ? null : (
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
              {enterprise.highlights.map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="shrink-0 lg:w-52">{button(enterprise, "btn-secondary")}</div>
      </article>
    </div>
  );
}
