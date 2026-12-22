import { Check, Minus } from "lucide-react";
import { type Feature, FEATURE_LABELS, formatLimit, formatPlanPrice, type Limits, PLANS } from "../../shared/plans";
import Faq from "../site/Faq";
import { Intro } from "../site/MarketingLayout";
import PricingCards from "../site/PricingCards";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import { Notice } from "../ui/kit";

const LIMIT_LABELS: [keyof Limits, string][] = [
  ["rowsPerRun", "Rows per run"],
  ["runsPerMonth", "Saved runs a month"],
  ["savedReports", "Saved reports"],
  ["trackers", "Trackers"],
  ["projects", "Projects"],
  ["recordsPerType", "Records of each type"],
  ["members", "Team members"],
];

/** Keeps the row label in view while the plan columns scroll on small screens. */
const rowHead = "sticky left-0 z-[1] bg-surface !whitespace-normal max-md:w-36 max-md:min-w-36";

const value = (n: number) => (n >= 1_000_000_000 ? "Contract" : formatLimit(n));

/** The "Projects" and "Team members" limit rows already cover these two. */
const COMPARE_FEATURES = (Object.keys(FEATURE_LABELS) as Feature[]).filter((f) => f !== "savedProjects" && f !== "team");

const PRICING_FAQ = [
  { q: "Can I change plans?", a: "Yes. Upgrade or downgrade from Subscription in your dashboard. Changing between paid plans starts a new monthly period at the new price, and unused days on the old plan are not credited. To move to Free, cancel from Billing." },
  { q: "How do I cancel?", a: "Cancel from Billing at any time. You keep your plan until the end of the period you have paid for, then move to Free. Your data stays available." },
  { q: "How do I pay?", a: "Monthly in rand through PayFast, which accepts South African cards and other methods it offers. We never see your card number." },
  { q: "What is included in Enterprise?", a: "Contract limits, implementation support and a service level agreement. Integrations and extra permissions are built to order. We agree the scope and price after a discovery call." },
];

/** What happens after choosing a paid plan, which depends on what this deployment has switched on. */
function buyingSteps(backend: boolean, payments: boolean, signedIn: boolean): [string, string][] {
  if (!backend) {
    return [
      ["Send a plan request", "Choose a plan and tell us your name, business and email."],
      ["We reply by email", "We confirm what you need and how to pay."],
      ["Your plan is set up", "We open your workspace on the plan you chose."],
    ];
  }
  const account: [string, string] = signedIn
    ? ["Choose a plan", "Your Subscription page opens with that plan selected."]
    : ["Create your account", "Or sign in. The plan you chose stays selected."];
  if (!payments) {
    return [
      account,
      ["Request activation", "Card payments are being set up, so send a short plan request."],
      ["We activate it", "We reply by email and switch your workspace to the plan."],
    ];
  }
  return [
    account,
    ["Pay on PayFast", "Payment is monthly in rand. We never see your card number."],
    ["Your plan switches on", "Usually within a minute. Cancel from Billing at any time."],
  ];
}

export default function Pricing() {
  const { backend, loading, me, user } = useSession();
  const steps = loading ? [] : buyingSteps(backend, Boolean(me?.config?.payments), Boolean(user));
  return (
    <>
      <Intro eyebrow="Pricing" title="Plans that start free and grow with your business" text="Prices are per workspace, billed monthly in South African rand. Start on Free and upgrade when you need more." />
      <div className="container-page space-y-14 py-10 sm:py-12">
        <div className="space-y-4">
          {!loading && !backend ? <Notice tone="info">Online sign-up is not switched on for this site yet. Send a plan request and we will set your plan up.</Notice> : null}
          {!loading && backend && me?.config && !me.config.payments ? <Notice tone="info">Card payments are being set up. You can create a free account now and request a paid plan.</Notice> : null}
          <PricingCards />
        </div>
        {steps.length ? (
          <section aria-labelledby="buying-heading">
            <h2 id="buying-heading" className="text-2xl font-bold">How a paid plan works</h2>
            <ol className="mt-6 grid gap-6 md:grid-cols-3">
              {steps.map(([title, text], i) => (
                <li key={title} className="border-t-2 border-accent pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-3">Step {i + 1}</p>
                  <h3 className="mt-1 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-ink-3">{text}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
        <section aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="text-2xl font-bold">Compare plans</h2>
          <p className="mt-2 text-xs text-ink-3 md:hidden">Scroll sideways to see every plan.</p>
          <div className="card table-wrap mt-4">
            <table className="table min-w-[44rem]">
              <thead>
                <tr>
                  <th scope="col" className={rowHead}>Included</th>
                  {PLANS.map((p) => (
                    <th key={p.key} scope="col" className="!text-sm !normal-case !tracking-normal">
                      {p.name}
                      <span className="block text-xs font-normal">{formatPlanPrice(p.priceCents)}{p.priceCents ? "/mo" : ""}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LIMIT_LABELS.map(([key, label]) => (
                  <tr key={key}>
                    <th scope="row" className={`${rowHead} !normal-case !text-sm !font-medium !tracking-normal !text-ink`}>{label}</th>
                    {PLANS.map((p) => <td key={p.key} className="tabular-nums">{value(p.limits[key])}</td>)}
                  </tr>
                ))}
                {COMPARE_FEATURES.map((feature) => (
                  <tr key={feature}>
                    <th scope="row" className={`${rowHead} !normal-case !text-sm !font-medium !tracking-normal !text-ink`}>{FEATURE_LABELS[feature]}</th>
                    {PLANS.map((p) => (
                      <td key={p.key}>
                        {p.features.includes(feature) ? <><Check className="h-4 w-4 text-success" aria-hidden="true" /><span className="sr-only">Included</span></> : <><Minus className="h-4 w-4 text-ink-3" aria-hidden="true" /><span className="sr-only">Not included</span></>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-3">The free tools, Excel course and Excel Academy are available without an account on every plan.</p>
        </section>
        <section className="max-w-3xl" aria-labelledby="billing-faq">
          <h2 id="billing-faq" className="mb-4 text-2xl font-bold">Billing questions</h2>
          <Faq items={PRICING_FAQ} />
          <p className="mt-6 text-sm text-ink-2">
            Not sure which plan fits? <Link className="font-semibold text-link underline" to="/contact">Ask us</Link>, or check the{" "}
            <Link className="text-link underline" to="/savings-calculator">savings calculator</Link> first.
          </p>
        </section>
      </div>
    </>
  );
}
