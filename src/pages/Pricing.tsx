import { Check, Minus } from "lucide-react";
import { FEATURE_LABELS, formatPlanPrice, PLANS, type Feature, type Limits } from "../../shared/plans";
import Faq from "../site/Faq";
import { Intro } from "../site/MarketingLayout";
import PricingCards from "../site/PricingCards";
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

const value = (n: number) => (n >= 1_000_000_000 ? "Contract" : n.toLocaleString("en-US")); // matches the "10,000" style on the plan cards

/** The "Projects" and "Team members" limit rows already cover these two. */
const COMPARE_FEATURES = (Object.keys(FEATURE_LABELS) as Feature[]).filter((f) => f !== "savedProjects" && f !== "team");

const PRICING_FAQ = [
  { q: "Can I change plans?", a: "Yes. Upgrade or downgrade from Subscription in your dashboard. Changing between paid plans starts a new monthly period at the new price, and unused days on the old plan are not credited. To move to Free, cancel from Billing." },
  { q: "How do I cancel?", a: "Cancel from Billing at any time. You keep your plan until the end of the period you have paid for, then move to Free. Your data stays available." },
  { q: "How do I pay?", a: "Monthly in rand through PayFast, which accepts South African cards and other methods it offers. We never see your card number." },
  { q: "What is included in Enterprise?", a: "Integrations, contract limits, advanced permissions, implementation support and service level agreements, agreed after a discovery call." },
];

export default function Pricing() {
  const { backend, loading, me } = useSession();
  return (
    <>
      <Intro eyebrow="Pricing" title="Plans that start free and grow with your business" text="Prices are per workspace, billed monthly in South African rand. Start on Free and upgrade when you need more." />
      <div className="container-page space-y-12 py-12">
        {!loading && !backend ? <Notice tone="info">Online sign-up is not switched on for this site yet. Send an enquiry and we will set your plan up.</Notice> : null}
        {!loading && backend && me?.config && !me.config.payments ? <Notice tone="info">Card payments are being set up. You can create a free account now.</Notice> : null}
        <PricingCards current={me?.user ? me.plan : undefined} />
        <section aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="text-2xl font-bold">Compare plans</h2>
          <div className="card table-wrap mt-4">
            <table className="table min-w-[44rem]">
              <thead>
                <tr>
                  <th scope="col">Included</th>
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
                    <th scope="row" className="!normal-case !text-sm !font-medium !tracking-normal !text-ink">{label}</th>
                    {PLANS.map((p) => <td key={p.key} className="tabular-nums">{value(p.limits[key])}</td>)}
                  </tr>
                ))}
                {COMPARE_FEATURES.map((feature) => (
                  <tr key={feature}>
                    <th scope="row" className="!normal-case !text-sm !font-medium !tracking-normal !text-ink">{FEATURE_LABELS[feature]}</th>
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
        </section>
      </div>
    </>
  );
}
