import { Check } from "lucide-react";
import { formatPlanPrice, PLANS, type Plan } from "../../shared/plans";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";

function action(plan: Plan, signedIn: boolean, backend: boolean) {
  if (plan.key === "enterprise") return { label: "Contact sales", path: "/automation#enquiry" };
  if (!backend) return plan.key === "free" ? { label: "Start free", path: "/data-cleaner" } : { label: "Ask about this plan", path: "/automation#enquiry" };
  if (plan.key === "free") return { label: signedIn ? "Open dashboard" : "Start free", path: signedIn ? "/app" : "/signup" };
  const target = `/app/subscription?plan=${plan.key}`;
  return { label: `Choose ${plan.name}`, path: signedIn ? target : `/signup?next=${encodeURIComponent(target)}` };
}

export default function PricingCards({ current }: { current?: string }) {
  const { user, backend } = useSession();
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      {PLANS.map((plan) => {
        const popular = plan.key === "business";
        const cta = action(plan, Boolean(user), backend);
        return (
          <article key={plan.key} className={`card flex flex-col p-5 ${popular ? "border-accent shadow-3" : ""}`} aria-labelledby={`plan-${plan.key}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 id={`plan-${plan.key}`} className="text-base font-semibold">{plan.name}</h3>
              {popular ? <span className="badge badge-blue">Most popular</span> : null}
              {current === plan.key ? <span className="badge badge-green">Current plan</span> : null}
            </div>
            <p className="mt-3">
              <span className="text-3xl font-bold tabular-nums">{formatPlanPrice(plan.priceCents)}</span>
              {plan.priceCents ? <span className="text-sm text-ink-3"> /month</span> : null}
            </p>
            <p className="mt-2 text-sm text-ink-3">{plan.summary}</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {plan.highlights.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link to={cta.path} className={`btn mt-5 w-full ${popular ? "btn-primary" : "btn-secondary"}`}>{cta.label}</Link>
          </article>
        );
      })}
    </div>
  );
}
