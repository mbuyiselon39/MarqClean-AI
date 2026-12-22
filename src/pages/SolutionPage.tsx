import { ArrowRight, CircleAlert } from "lucide-react";
import { formatPlanPrice, planByKey } from "../../shared/plans";
import { TEMPLATES } from "../../shared/templates";
import type { Solution } from "../content/solutions";
import { planAction } from "../lib/plan-links";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import { Intro } from "../site/MarketingLayout";

export default function SolutionPage({ solution }: { solution: Solution }) {
  const { user, backend, me } = useSession();
  const plan = planByKey(solution.plan);
  const action = planAction(plan, { signedIn: Boolean(user), backend, current: user ? me?.plan : undefined, cancelled: me?.subscription?.status === "cancelled" });
  const start = user ? "/app" : backend ? "/signup" : "/data-cleaner";
  return (
    <>
      <Intro eyebrow="Solutions" title={solution.title} text={solution.lead}>
        <Link to={start} className="btn btn-primary btn-lg">{user ? "Open your dashboard" : "Try MarqClean AI Free"}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link to="/health-check" className="btn btn-secondary btn-lg">Check a spreadsheet</Link>
      </Intro>
      <div className="container-page space-y-14 py-12">
        <section className="grid gap-8 lg:grid-cols-2" aria-labelledby="pains-heading">
          <div>
            <h2 id="pains-heading" className="text-2xl font-bold">Sound familiar?</h2>
            <ul className="mt-5 space-y-3">
              {solution.pains.map((pain) => (
                <li key={pain} className="card flex items-start gap-3 p-4">
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-[rgb(var(--warning))]" aria-hidden="true" />
                  <span className="text-sm font-medium">{pain}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold">How MarqClean AI helps</h2>
            <ul className="mt-5 space-y-3">
              {solution.helps.map(([title, text]) => (
                <li key={title} className="card p-4">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-ink-3">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section aria-labelledby="templates-heading">
          <h2 id="templates-heading" className="text-2xl font-bold">Useful templates</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {solution.templates.map((slug) => {
              const template = TEMPLATES.find((t) => t.slug === slug);
              return template ? (
                <li key={slug}>
                  <Link to={`/templates#${slug}`} className="card card-pad block h-full hover:border-accent">
                    <h3 className="font-semibold">{template.name}</h3>
                    <p className="mt-1 text-sm text-ink-3">{template.summary}</p>
                  </Link>
                </li>
              ) : null;
            })}
          </ul>
        </section>
        <section className="rounded-lg bg-navy p-6 text-slate-300 sm:p-10">
          <h2 className="text-2xl font-bold text-white">Suggested plan: {plan.name}, {formatPlanPrice(plan.priceCents)} a month</h2>
          <p className="mt-2 max-w-2xl">{solution.planReason}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={action.path} className="btn btn-primary">{action.label}</Link>
            <Link to="/pricing" className="btn border border-white/25 text-white hover:bg-white/10">Compare plans</Link>
            <Link to="/automation" className="btn btn-ghost text-slate-300 hover:!bg-white/10 hover:!text-white">Request custom automation</Link>
          </div>
        </section>
      </div>
    </>
  );
}
