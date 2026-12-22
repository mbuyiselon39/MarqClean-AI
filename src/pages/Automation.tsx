/** Custom automation services and the enquiry form that feeds the sales pipeline. */
import { useEffect, useState } from "react";
import { BarChart3, ClipboardList, FileSpreadsheet, GitCompareArrows, LayoutDashboard, Workflow, Wrench, CircleCheck, type LucideIcon } from "lucide-react";
import { AUTOMATION_TYPES, BUDGETS, TIMELINES } from "../../shared/enquiry";
import { SUPPORT_EMAIL } from "../content/legal";
import { SERVICES as CONSULTING } from "../content/services";
import { api, ApiError, errorMessage } from "../lib/api";
import { useLocation } from "../lib/router";
import { useSession } from "../lib/session";
import { Intro } from "../site/MarketingLayout";
import { Notice, SelectField, TextField } from "../ui/kit";

const SERVICES: [LucideIcon, (typeof AUTOMATION_TYPES)[number], string][] = [
  [FileSpreadsheet, "Excel", "Macros, formulas and templates that remove repetitive spreadsheet steps."],
  [BarChart3, "Reporting", "Reports that build themselves from your exports, on a schedule you choose."],
  [GitCompareArrows, "Reconciliation", "Matching rules tuned to your bank, ledger and supplier statements."],
  [Workflow, "Workflow", "Requests, approvals and handovers that do not get lost in email."],
  [LayoutDashboard, "Dashboards", "The numbers your team needs, in one view, kept up to date."],
  [ClipboardList, "Admin process improvement", "Map the process, remove the duplicate work, document the new way."],
  [Wrench, "Custom tools", "A purpose-built tool when off the shelf does not fit."],
];

const PROCESS = ["Tell us about the current process", "A short discovery call to confirm scope", "A written proposal with price and timeline", "Build, test with your data and hand over"];

const blank = {
  businessName: "", industry: "", contactPerson: "", email: "", automationType: "", currentProcess: "",
  businessProblem: "", workload: "", desiredOutcome: "", budgetRange: "", timeline: "", website: "",
};

export default function Automation() {
  const { backend, loading } = useSession();
  const [form, setForm] = useState(blank);
  const [state, setState] = useState<{ busy?: boolean; sent?: boolean; error?: string }>({});
  const set = (key: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  // Service pages link here with ?service=<slug>, so the enquiry says which one.
  const { search } = useLocation();
  const service = CONSULTING.find((item) => item.slug === new URLSearchParams(search).get("service"));
  useEffect(() => {
    if (service) setForm((f) => (f.desiredOutcome ? f : { ...f, desiredOutcome: `Help with ${service.title}. ` }));
  }, [service]);

  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Automation enquiry: ${form.businessName || "my business"}`)}&body=${encodeURIComponent(
    [
      `Business: ${form.businessName}`, `Industry: ${form.industry}`, `Contact: ${form.contactPerson} (${form.email})`, `Type: ${form.automationType}`,
      `Current process: ${form.currentProcess}`, `Problem: ${form.businessProblem}`, `Workload: ${form.workload}`, `Desired outcome: ${form.desiredOutcome}`,
      `Budget: ${form.budgetRange}`, `Timeline: ${form.timeline}`,
    ].join("\n"),
  )}`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!backend) {
      window.location.href = mailto;
      return;
    }
    setState({ busy: true });
    try {
      await api("/enquiries", { method: "POST", body: form });
      setState({ sent: true });
      setForm(blank);
    } catch (e) {
      setState({ error: e instanceof ApiError && e.code === "backend_unavailable" ? `Online enquiries are not switched on yet. Email ${SUPPORT_EMAIL} instead.` : errorMessage(e) });
    }
  };

  return (
    <>
      <Intro eyebrow="Automation services" title="Custom automation for the work your team repeats" text="When a template or tool is not enough, we design and build the workflow around your process.">
        <a href="#enquiry" className="btn btn-primary btn-lg">Request custom automation</a>
      </Intro>
      <div className="container-page space-y-14 py-12">
        <section aria-labelledby="what-heading">
          <h2 id="what-heading" className="text-2xl font-bold">What we automate</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map(([Icon, title, text]) => (
              <li key={title} className="card card-pad">
                <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-ink-3">{text}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="process-heading">
          <h2 id="process-heading" className="text-2xl font-bold">How an engagement works</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {PROCESS.map((step, i) => (
              <li key={step} className="card card-pad">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-sm font-bold text-accent-ink">{i + 1}</span>
                <p className="mt-3 text-sm font-semibold">{step}</p>
              </li>
            ))}
          </ol>
        </section>
        <section id="enquiry" className="mx-auto max-w-3xl" aria-labelledby="enquiry-heading">
          <h2 id="enquiry-heading" className="text-2xl font-bold">Tell us about your process</h2>
          <p className="mt-2 text-sm text-ink-3">All fields are required. We use your details only to respond to this enquiry.</p>
          {service ? <div className="mt-4"><Notice tone="info">You are enquiring about {service.title}.</Notice></div> : null}
          {!loading && !backend ? <div className="mt-4"><Notice tone="info">Submitting opens your email app with the details filled in.</Notice></div> : null}
          {state.sent ? (
            <div className="card card-pad mt-6 flex items-start gap-3">
              <CircleCheck className="h-6 w-6 text-success" aria-hidden="true" />
              <div>
                <p className="font-semibold">Thank you. Your enquiry has been received.</p>
                <p className="mt-1 text-sm text-ink-3">We will reply to arrange a discovery call. You can also reach us at {SUPPORT_EMAIL}.</p>
                <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => setState({})}>Send another</button>
              </div>
            </div>
          ) : (
            <form className="card card-pad mt-6 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
              <TextField label="Business name" required maxLength={160} autoComplete="organization" value={form.businessName} onChange={set("businessName")} />
              <TextField label="Industry" required maxLength={80} value={form.industry} onChange={set("industry")} placeholder="For example retail or accounting" />
              <TextField label="Contact person" required maxLength={120} autoComplete="name" value={form.contactPerson} onChange={set("contactPerson")} />
              <TextField label="Email address" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set("email")} />
              <SelectField label="Type of automation" required placeholder="Choose" options={AUTOMATION_TYPES} value={form.automationType} onChange={set("automationType")} />
              <TextField label="Estimated workload" required maxLength={300} value={form.workload} onChange={set("workload")} placeholder="For example 10 hours a week" />
              <div className="sm:col-span-2"><TextField multiline label="Current process" required maxLength={4000} value={form.currentProcess} onChange={set("currentProcess")} placeholder="What happens today, step by step" /></div>
              <div className="sm:col-span-2"><TextField multiline label="Business problem" required maxLength={4000} value={form.businessProblem} onChange={set("businessProblem")} placeholder="What goes wrong or takes too long" /></div>
              <div className="sm:col-span-2"><TextField multiline label="Desired outcome" required maxLength={2000} value={form.desiredOutcome} onChange={set("desiredOutcome")} /></div>
              <SelectField label="Budget range" required placeholder="Choose" options={BUDGETS} value={form.budgetRange} onChange={set("budgetRange")} />
              <SelectField label="Timeline" required placeholder="Choose" options={TIMELINES} value={form.timeline} onChange={set("timeline")} />
              <div className="hidden" aria-hidden="true">
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label>
              </div>
              {state.error ? <div className="sm:col-span-2"><Notice tone="error">{state.error}</Notice></div> : null}
              <div className="sm:col-span-2">
                <button type="submit" className="btn btn-primary btn-lg" disabled={state.busy}>{state.busy ? "Sending" : "Send enquiry"}</button>
              </div>
            </form>
          )}
        </section>
      </div>
    </>
  );
}
