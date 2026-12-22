import {
  ArrowRight, Briefcase, Clock, FileSpreadsheet, FolderKanban, GitCompareArrows, Handshake, Headset, Landmark, Receipt, ShieldCheck, Sparkles,
  type LucideIcon,
} from "lucide-react";
import { TEMPLATES } from "../../shared/templates";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import Faq, { HOME_FAQ } from "../site/Faq";
import HeroDemo from "../site/HeroDemo";
import { SOLUTION_LINKS } from "../site/nav";
import PricingCards from "../site/PricingCards";

const JOBS: { icon: LucideIcon; title: string; text: string; to: string; action: string }[] = [
  { icon: Sparkles, title: "Clean data", text: "Trim spaces, fix names and formats and remove duplicates, with a before and after preview.", to: "/data-cleaner", action: "Open the data cleaner" },
  { icon: GitCompareArrows, title: "Reconcile", text: "Match statements to ledgers. Differences, repeats and missing items are listed for review.", to: "/reconciliation-hub", action: "Open Reconciliation Hub" },
  { icon: Landmark, title: "Convert statements", text: "Turn PDF, TXT or CSV bank statements into Excel, CSV or QIF files.", to: "/data-cleaner#tool=bank", action: "Convert a statement" },
  { icon: FileSpreadsheet, title: "Automate Excel", text: `Sort, subtotal and apply formulas in bulk, or start from one of ${TEMPLATES.length} ready-made templates.`, to: "/excel-automation", action: "Open Excel automation" },
];

const WORKSPACE: [LucideIcon, string][] = [
  [FolderKanban, "Projects and tasks"],
  [Clock, "Time tracking"],
  [Headset, "Service desk"],
  [Handshake, "CRM and deals"],
  [Receipt, "Invoicing and payments"],
  [Briefcase, "Client portal and forms"],
];

const STEPS = [
  ["Bring your file", "A CSV or Excel export, or a PDF statement. It is read in your browser, not uploaded."],
  ["Check every change", "Compare before and after, and review the exceptions before you export anything."],
  ["Download or save", "Export a clean file or report. With an account, save the run to your history."],
];

const eyebrow = "eyebrow";
const heading = "mt-3 text-3xl font-bold";
const band = "py-14 sm:py-20";

export default function Home() {
  const { user, backend } = useSession();
  const primary = user ? "/app" : backend ? "/signup" : "/data-cleaner";
  const workspace = user ? { to: "/app", label: "Open your dashboard" } : backend ? { to: "/signup", label: "Create a free account" } : { to: "/pricing", label: "See plans" };

  return (
    <>
      <section className="bg-navy text-slate-300" aria-labelledby="hero-heading">
        <div className="container-page grid items-center gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:py-20">
          <div>
            <p className="eyebrow !text-emerald">Your Business Operations, Simplified.</p>
            <h1 id="hero-heading" className="mt-4 text-4xl font-bold leading-tight text-white sm:text-5xl">Stop Wasting Hours on Spreadsheets.</h1>
            <p className="mt-5 max-w-xl text-lg">Clean messy exports, reconcile bank statements against your books and turn the results into reports you can trust.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={primary} className="btn btn-primary btn-lg">{user ? "Open your dashboard" : "Try MarqClean AI Free"}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              <Link to="/health-check" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">Check a spreadsheet</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald" aria-hidden="true" />Files processed on your device</li>
              <li className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4 text-emerald" aria-hidden="true" />Works with Excel and CSV</li>
              <li className="flex items-center gap-2"><Receipt className="h-4 w-4 text-emerald" aria-hidden="true" />Priced in rand</li>
            </ul>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section id="features" className={band} aria-labelledby="features-heading">
        <div className="container-page">
          <p className={eyebrow}>What you can do</p>
          <h2 id="features-heading" className={heading}>From raw export to checked result</h2>
          <p className="lead mt-3 max-w-2xl">Excel cleaning, reconciliation and reporting software for South African businesses.</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {JOBS.map((job) => (
              <li key={job.title}>
                <Link to={job.to} className="card card-link group flex h-full flex-col p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-md bg-accent-tint text-accent"><job.icon className="h-5 w-5" aria-hidden="true" /></span>
                  <h3 className="mt-4 font-semibold">{job.title}</h3>
                  <p className="mt-1 flex-1 text-sm text-ink-3">{job.text}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-link">{job.action}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6 grid gap-8 rounded-lg bg-navy p-6 text-slate-300 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <h3 className="text-2xl font-bold text-white">A workspace for the rest of the job</h3>
              <p className="mt-3 text-sm">Keep the work that comes after the spreadsheet in one place, with dashboards and printable reports for your team.</p>
              <Link to={workspace.to} className="btn btn-primary mt-6">{workspace.label}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
            <ul className="grid gap-3 min-[420px]:grid-cols-2">
              {WORKSPACE.map(([Icon, title]) => (
                <li key={title} className="flex items-center gap-3 rounded-md border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white">
                  <Icon className="h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
                  {title}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="how-it-works" className={`${band} border-y border-line bg-surface`} aria-labelledby="how-heading">
        <div className="container-page">
          <p className={eyebrow}>How it works</p>
          <h2 id="how-heading" className={heading}>Three steps, and you see every change</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t-2 border-accent pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-3">Step {i + 1}</p>
                <h3 className="mt-1 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-ink-3">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="text-ink-2">Wondering if it is worth it?</span>
            <Link to="/savings-calculator" className="inline-flex items-center gap-1 font-semibold text-link hover:underline">Estimate what manual work costs you<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </p>
        </div>
      </section>

      <section className={band} aria-labelledby="solutions-heading">
        <div className="container-page">
          <p className={eyebrow}>Solutions</p>
          <h2 id="solutions-heading" className={heading}>Built around how your team works</h2>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            {SOLUTION_LINKS.map((item) => (
              <li key={item.path}>
                <Link to={item.path} className="card card-link flex h-full items-center gap-2 px-3 py-3 text-sm font-semibold sm:px-4">
                  <item.icon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="pricing" className={`${band} border-y border-line bg-surface`} aria-labelledby="pricing-heading">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrow}>Pricing</p>
              <h2 id="pricing-heading" className={heading}>Simple monthly plans in rand</h2>
            </div>
            <Link to="/pricing" className="btn btn-ghost">Compare plans in detail<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
          <div className="mt-8"><PricingCards compact /></div>
        </div>
      </section>

      <section id="faq" className={band} aria-labelledby="faq-heading">
        <div className="container-page grid gap-8 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
          <div>
            <p className={eyebrow}>Questions</p>
            <h2 id="faq-heading" className={heading}>Answered plainly</h2>
            <p className="mt-3 text-sm text-ink-3">
              Something else? <Link to="/contact" className="font-semibold text-link underline">Contact us</Link>. Also free to use: <Link to="/templates" className="text-link underline">Excel templates</Link>, the <Link to="/excel-learning" className="text-link underline">Excel for Data Analysis course</Link> and the <Link to="/excel-academy" className="text-link underline">Excel Academy</Link>.
            </p>
          </div>
          <Faq items={HOME_FAQ} />
        </div>
      </section>

      <section className="bg-navy text-center text-slate-300" aria-labelledby="cta-heading">
        <div className="container-page py-14">
          <h2 id="cta-heading" className="text-3xl font-bold text-white">Spend Less Time on Manual Work.</h2>
          <p className="mx-auto mt-3 max-w-xl">Start with one messy file. See what needs fixing, fix it and keep the result.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={primary} className="btn btn-primary btn-lg">{user ? "Open your dashboard" : "Get Started Free"}</Link>
            <Link to="/automation" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">Request custom automation</Link>
          </div>
        </div>
      </section>
    </>
  );
}
