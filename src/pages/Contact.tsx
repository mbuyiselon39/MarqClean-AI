/**
 * Contact, support and plan requests. Plan buttons link here with ?plan=<key>
 * when online sign-up or card payment is not available for that plan.
 */
import { useEffect, useState } from "react";
import { Check, CircleCheck, LifeBuoy, Mail, Workflow } from "lucide-react";
import { ENQUIRY_PLAN_KEYS, formatPlanPrice, planByKey, type Plan } from "../../shared/plans";
import { SUPPORT_EMAIL } from "../content/legal";
import { api, ApiError, errorMessage } from "../lib/api";
import { isEnquiryPlanKey } from "../lib/plan-links";
import { Link, useLocation } from "../lib/router";
import { useSession } from "../lib/session";
import { Intro } from "../site/MarketingLayout";
import { Notice, SelectField, TextField } from "../ui/kit";

const priceLabel = (plan: Plan) => (plan.priceCents ? `${formatPlanPrice(plan.priceCents)} a month` : "custom pricing");

const PLAN_OPTIONS = ENQUIRY_PLAN_KEYS.map((key) => {
  const plan = planByKey(key);
  return { value: key, label: `${plan.name}, ${priceLabel(plan)}` };
});

export default function Contact() {
  const { search } = useLocation();
  const requested = new URLSearchParams(search).get("plan");
  const fromLink = isEnquiryPlanKey(requested) ? planByKey(requested) : null;
  const { backend, loading, user, me } = useSession();
  const [form, setForm] = useState({ plan: fromLink?.key ?? "", contactPerson: "", businessName: "", email: "", message: "", website: "" });
  const [state, setState] = useState<{ busy?: boolean; sent?: string; error?: string }>({});
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const plan = isEnquiryPlanKey(form.plan) ? planByKey(form.plan) : null;

  useEffect(() => {
    if (isEnquiryPlanKey(requested)) setForm((f) => ({ ...f, plan: requested }));
  }, [requested]);

  // Signed-in customers should not have to type what we already know.
  const business = me?.org?.name ?? "";
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, contactPerson: f.contactPerson || user.name, email: f.email || user.email, businessName: f.businessName || business }));
  }, [user, business]);

  const mailto = () =>
    `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Plan request: ${plan?.name ?? ""} for ${form.businessName}`)}&body=${encodeURIComponent(
      [`Plan: ${plan?.name} (${plan ? priceLabel(plan) : ""})`, `Name: ${form.contactPerson}`, `Business: ${form.businessName}`, `Email: ${form.email}`, form.message].join("\n"),
    )}`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!backend) {
      window.location.href = mailto();
      return;
    }
    setState({ busy: true });
    try {
      await api("/enquiries/plan", { method: "POST", body: form });
      setState({ sent: plan?.name ?? "" });
    } catch (e) {
      setState({ error: e instanceof ApiError && e.code === "backend_unavailable" ? `Online requests are not switched on yet. Email ${SUPPORT_EMAIL} instead.` : errorMessage(e) });
    }
  };

  return (
    <>
      <Intro
        eyebrow="Contact"
        title={fromLink ? `Get the ${fromLink.name} plan` : "Contact and support"}
        text={fromLink ? "Send your details and we will reply by email about setting it up. Nothing is charged now." : "Ask about a plan, get help with a file, or tell us about a process you want automated."}
      />
      <div className="container-page grid gap-8 py-10 sm:py-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,.65fr)]">
        <section aria-labelledby="request-heading">
          <h2 id="request-heading" className="text-xl font-bold">Plan request</h2>
          {!loading && !backend ? <div className="mt-4"><Notice tone="info">Sending opens your email app with the details filled in.</Notice></div> : null}
          {state.sent !== undefined ? (
            <div className="card card-pad mt-4 flex items-start gap-3" role="status">
              <CircleCheck className="h-6 w-6 shrink-0 text-success" aria-hidden="true" />
              <div>
                <p className="font-semibold">Thank you. We received your request for the {state.sent} plan.</p>
                <p className="mt-1 text-sm text-ink-3">We will reply to {form.email}. Nothing has been charged.</p>
                <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => setState({})}>Change or send another</button>
              </div>
            </div>
          ) : (
            <form className="card card-pad mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
              <div className="sm:col-span-2"><SelectField label="Plan" required placeholder="Choose a plan" options={PLAN_OPTIONS} value={form.plan} onChange={set("plan")} /></div>
              <TextField label="Your name" required maxLength={120} autoComplete="name" value={form.contactPerson} onChange={set("contactPerson")} />
              <TextField label="Business name" required maxLength={160} autoComplete="organization" value={form.businessName} onChange={set("businessName")} />
              <div className="sm:col-span-2"><TextField label="Email address" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set("email")} /></div>
              <div className="sm:col-span-2"><TextField multiline label="Anything we should know? (optional)" maxLength={2000} value={form.message} onChange={set("message")} placeholder="Team size, rows per month, the files you work with" /></div>
              <div className="hidden" aria-hidden="true">
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label>
              </div>
              {state.error ? <div className="sm:col-span-2"><Notice tone="error">{state.error}</Notice></div> : null}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2">
                <button type="submit" className="btn btn-primary btn-lg" disabled={state.busy}>{state.busy ? "Sending" : "Send plan request"}</button>
                <p className="text-xs text-ink-3">We use your details only to reply. See the <Link className="text-link underline" to="/privacy">Privacy Policy</Link>.</p>
              </div>
            </form>
          )}
        </section>

        <aside className="space-y-4" aria-label="Plan summary and other ways to reach us">
          {plan ? (
            <div className="card card-pad !border-accent">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-3">Your choice</p>
              <p className="mt-1 text-lg font-bold">{plan.name}</p>
              <p className="text-sm text-ink-2 first-letter:uppercase">{priceLabel(plan)}</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {plan.highlights.map((item) => (
                  <li key={item} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link className="mt-3 inline-block text-sm font-semibold text-link underline" to="/pricing">Compare plans</Link>
            </div>
          ) : null}
          <div className="card card-pad">
            <LifeBuoy className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="mt-3 font-semibold">Help with a file or your account</h2>
            <p className="mt-1 text-sm text-ink-3">
              Include the file type, rough row count, browser and what you were doing. Do not send sensitive statements or customer lists unless we agree a secure way to share them.
              {backend && !user ? " Signed-in customers can also open a ticket from the dashboard." : null}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn btn-secondary btn-sm" href={`mailto:${SUPPORT_EMAIL}`}><Mail className="h-4 w-4" aria-hidden="true" />Email support</a>
              {user ? <Link className="btn btn-ghost btn-sm" to="/app/support">Open a ticket</Link> : null}
            </div>
            <p className="mt-2 break-all text-xs text-ink-3">{SUPPORT_EMAIL}</p>
          </div>
          <div className="card card-pad">
            <Workflow className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="mt-3 font-semibold">Custom automation</h2>
            <p className="mt-1 text-sm text-ink-3">Tell us about a repetitive process and we will reply to arrange a discovery call.</p>
            <Link className="btn btn-secondary btn-sm mt-3" to="/automation#enquiry">Automation enquiry</Link>
          </div>
        </aside>
      </div>
    </>
  );
}
