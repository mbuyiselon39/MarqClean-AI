import { lazy, Suspense } from "react";
import {
  ArrowRight, BadgeCheck, BookOpen, Briefcase, Clock, Copy, FileBarChart, FileSpreadsheet, FileWarning, FolderKanban, GitCompareArrows,
  GraduationCap, Handshake, Headset, LayoutTemplate, ListChecks, Receipt, ShieldCheck, Sparkles, TrendingDown, TriangleAlert, Upload,
  type LucideIcon,
} from "lucide-react";
import { TEMPLATES } from "../../shared/templates";
import SavingsCalculator from "../features/SavingsCalculator";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import Faq, { HOME_FAQ } from "../site/Faq";
import { SOLUTION_LINKS } from "../site/nav";
import PricingCards from "../site/PricingCards";
import { PageLoading } from "../ui/kit";

const HealthCheck = lazy(() => import("../features/HealthCheck"));

const PROBLEMS: [LucideIcon, string, string][] = [
  [Copy, "Duplicate records", "The same customer or invoice captured twice skews every total that follows."],
  [GitCompareArrows, "Manual reconciliations", "Matching statements line by line takes days at month end and still misses items."],
  [FileWarning, "Inconsistent or missing data", "Mixed date formats, blank fields and stray spaces break formulas and imports."],
  [FileBarChart, "Repetitive reporting", "The same spreadsheet rebuilt every week, by hand, before anyone can decide anything."],
  [Receipt, "Outstanding payments", "Invoices slip when nobody can see what is overdue and who to follow up."],
  [TrendingDown, "Poor visibility", "Work is spread across inboxes and files, so problems surface late."],
];

const STEPS: [LucideIcon, string, string][] = [
  [Upload, "Upload your data", "CSV, Excel or PDF statements from your bank, accounting system or CRM."],
  [ListChecks, "Select a tool", "Health check, cleaning, reconciliation, automation or a report template."],
  [Sparkles, "Process and review", "Compare before and after, and check the exceptions before you export."],
  [BadgeCheck, "Download the results", "Export a clean file or report, and save the run to your history."],
];

const MODULES: [LucideIcon, string, string, string][] = [
  [Sparkles, "Data cleaning", "Trim, standardise, validate and remove duplicates with a before and after preview.", "/data-cleaner"],
  [GitCompareArrows, "Reconciliation", "Match bank statements to ledgers, with differences and missing items listed.", "/reconciliation-hub"],
  [FileBarChart, "Reports and dashboards", "Save run summaries, view your dashboard and print reports.", "/signup"],
  [LayoutTemplate, "Excel templates", "Payment, invoice, expense, task and reporting workbooks.", "/templates"],
];

const WORKSPACE: [LucideIcon, string, string][] = [
  [FolderKanban, "Projects and tasks", "Plan work, assign tasks and see what is late."],
  [Clock, "Time tracking", "Log hours against projects and turn billable time into invoices."],
  [Headset, "Service desk", "Track client and internal requests to resolution."],
  [Handshake, "CRM and deals", "Keep contacts, opportunities and follow-ups in one pipeline."],
  [Receipt, "Invoicing", "Create invoices, record payments and chase what is outstanding."],
  [Briefcase, "Client portal and forms", "Share progress with clients and collect requests online."],
];

function HeroPreview() {
  const rows = [
    ["INV-1001", "R4,600.00", "Matched", "badge-green"],
    ["INV-1005", "R875.00 vs R857.00", "Difference", "badge-amber"],
    ["INV-1007", "R3,200.00 twice", "Duplicate", "badge-red"],
    ["INV-1004", "R640.00", "Not on statement", "badge-red"],
  ];
  return (
    <div className="animate-rise relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden="true">
      <div className="card overflow-hidden text-ink shadow-4">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-sm font-semibold">Month-end check</p>
          <span className="badge">Sample data</span>
        </div>
        <div className="grid grid-cols-3 divide-x divide-line border-b border-line text-center">
          {[["82", "Quality score"], ["14", "Duplicates found"], ["212", "Lines matched"]].map(([value, label]) => (
            <div key={label} className="px-2 py-3">
              <p className="text-2xl font-bold tabular-nums">{value}</p>
              <p className="text-2xs text-ink-3">{label}</p>
            </div>
          ))}
        </div>
        <ul className="divide-y divide-line text-sm">
          {rows.map(([ref, amount, status, tone]) => (
            <li key={ref} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="font-semibold">{ref}</span>
              <span className="truncate text-ink-3 tabular-nums">{amount}</span>
              <span className={`badge ${tone}`}>{status}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card absolute -bottom-10 -left-3 hidden items-center gap-2 px-4 py-3 text-ink shadow-3 sm:flex">
        <TriangleAlert className="h-4 w-4 text-[rgb(var(--warning))]" />
        <p className="text-sm"><strong>18 exceptions</strong> to review</p>
      </div>
    </div>
  );
}

export default function Home() {
  const { user, backend } = useSession();
  const primary = user ? "/app" : backend ? "/signup" : "/data-cleaner";

  return (
    <>
      <section className="bg-navy text-slate-300">
        <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-[1.1fr_.9fr] lg:py-24">
          <div>
            <p className="eyebrow !text-emerald">Your Business Operations, Simplified.</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight text-white sm:text-5xl">Stop Wasting Hours on Spreadsheets.</h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">MarqClean AI helps businesses clean messy data, reconcile transactions, automate repetitive processes and generate professional reports.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={primary} className="btn btn-primary btn-lg">{user ? "Open your dashboard" : "Try MarqClean AI Free"}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              <a href="#how-it-works" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">See How It Works</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald" aria-hidden="true" />Files processed on your device</li>
              <li className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4 text-emerald" aria-hidden="true" />Works with Excel and CSV</li>
              <li className="flex items-center gap-2"><Receipt className="h-4 w-4 text-emerald" aria-hidden="true" />Priced in rand</li>
            </ul>
          </div>
          <HeroPreview />
        </div>
      </section>

      <section className="section" aria-labelledby="problem-heading">
        <div className="container-page">
          <p className="eyebrow">The problem</p>
          <h2 id="problem-heading" className="mt-3 max-w-2xl text-3xl font-bold">Manual Work Is Costing Your Business Time.</h2>
          <p className="lead mt-3 max-w-2xl">Clean Data. Smarter Workflows. Better Decisions. It starts with fixing the everyday spreadsheet problems.</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROBLEMS.map(([Icon, title, text]) => (
              <li key={title} className="card card-pad">
                <Icon className="h-5 w-5 text-[rgb(var(--error))]" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-ink-3">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how-it-works" className="section border-y border-line bg-surface" aria-labelledby="how-heading">
        <div className="container-page">
          <p className="eyebrow">How it works</p>
          <h2 id="how-heading" className="mt-3 text-3xl font-bold">From messy file to clear answer in four steps</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([Icon, title, text], i) => (
              <li key={title} className="card card-pad relative">
                <span className="absolute right-4 top-4 text-3xl font-bold text-ink-4/40" aria-hidden="true">{i + 1}</span>
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent-tint text-accent"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-ink-3">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="section" aria-labelledby="features-heading">
        <div className="container-page">
          <p className="eyebrow">Spreadsheet automation</p>
          <h2 id="features-heading" className="mt-3 max-w-2xl text-3xl font-bold">Excel cleaning, reconciliation and reporting software for South African businesses</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map(([Icon, title, text, path]) => (
              <li key={title}>
                <Link to={path === "/signup" ? (user ? "/app/reports" : primary) : path} className="card card-pad block h-full transition-colors hover:border-accent">
                  <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-ink-3">{text}</p>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-12 rounded-lg bg-navy p-6 text-slate-300 sm:p-10">
            <p className="eyebrow !text-emerald">Operations management tools</p>
            <h3 className="mt-3 max-w-2xl text-2xl font-bold text-white">Run the work around your numbers in the same workspace</h3>
            <ul className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
              {WORKSPACE.map(([Icon, title, text]) => (
                <li key={title} className="flex gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald" aria-hidden="true" />
                  <span>
                    <span className="block font-semibold text-white">{title}</span>
                    <span className="block text-sm text-slate-400">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs text-slate-400">Client portal is included from the Business plan, and public request forms from the Professional plan.</p>
          </div>
        </div>
      </section>

      <section id="health-check" className="section border-y border-line bg-surface" aria-labelledby="health-heading">
        <div className="container-page grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Free data health check</p>
            <h2 id="health-heading" className="mt-3 text-3xl font-bold">See what is wrong with a spreadsheet in seconds</h2>
            <p className="lead mt-3">Upload a CSV or Excel file to count rows and columns, duplicates, missing values and type inconsistencies, with a quality summary.</p>
            <p className="mt-4 text-sm text-ink-3">The file stays on your device.</p>
          </div>
          <Suspense fallback={<PageLoading />}>
            <HealthCheck compact />
          </Suspense>
        </div>
      </section>

      <section id="savings" className="section" aria-labelledby="savings-heading">
        <div className="container-page">
          <p className="eyebrow">Savings calculator</p>
          <h2 id="savings-heading" className="mt-3 text-3xl font-bold">What is manual work costing you?</h2>
          <div className="mt-8"><SavingsCalculator /></div>
        </div>
      </section>

      <section className="section border-y border-line bg-surface" aria-labelledby="solutions-heading">
        <div className="container-page">
          <p className="eyebrow">Small business automation</p>
          <h2 id="solutions-heading" className="mt-3 text-3xl font-bold">Built around how your team works</h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SOLUTION_LINKS.map((item) => (
              <li key={item.path}>
                <Link to={item.path} className="card flex h-full items-start gap-3 p-4 hover:border-accent">
                  <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="block text-xs text-ink-3">{item.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="pricing" className="section" aria-labelledby="pricing-heading">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Pricing</p>
              <h2 id="pricing-heading" className="mt-3 text-3xl font-bold">Simple monthly plans in rand</h2>
            </div>
            <Link to="/pricing" className="btn btn-ghost">Compare plans in detail<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
          <div className="mt-8"><PricingCards /></div>
        </div>
      </section>

      <section className="section border-y border-line bg-surface" aria-labelledby="resources-heading">
        <div className="container-page grid gap-4 md:grid-cols-3">
          <h2 id="resources-heading" className="sr-only">Templates and free learning</h2>
          <Link to="/templates" className="card card-pad block hover:border-accent">
            <LayoutTemplate className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold">{TEMPLATES.length} Excel templates</h3>
            <p className="mt-1 text-sm text-ink-3">Working formulas for payments, invoices, reconciliation, expenses, tasks and reporting.</p>
          </Link>
          <Link to="/excel-learning" className="card card-pad block hover:border-accent">
            <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold">Excel for Data Analysis</h3>
            <p className="mt-1 text-sm text-ink-3">A free 10-lesson course from basics to Power Query, with practice workbooks.</p>
          </Link>
          <Link to="/excel-academy" className="card card-pad block hover:border-accent">
            <GraduationCap className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold">Free Excel Academy</h3>
            <p className="mt-1 text-sm text-ink-3">Guided lessons, a searchable function reference and a printable cheat sheet.</p>
          </Link>
        </div>
      </section>

      <section id="faq" className="section" aria-labelledby="faq-heading">
        <div className="container-page max-w-3xl">
          <p className="eyebrow">Frequently asked questions</p>
          <h2 id="faq-heading" className="mt-3 text-3xl font-bold">Questions, answered plainly</h2>
          <div className="mt-8"><Faq items={HOME_FAQ} /></div>
        </div>
      </section>

      <section className="bg-navy text-center text-slate-300" aria-labelledby="cta-heading">
        <div className="container-page py-16">
          <h2 id="cta-heading" className="text-3xl font-bold text-white">Spend Less Time on Manual Work.</h2>
          <p className="mx-auto mt-3 max-w-xl">Start with one messy file. See what it costs you, fix it, and keep the result.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={primary} className="btn btn-primary btn-lg">{user ? "Open your dashboard" : "Get Started Free"}</Link>
            <Link to="/automation" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">Request custom automation</Link>
          </div>
        </div>
      </section>
    </>
  );
}
