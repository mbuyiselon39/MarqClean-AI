/** Signed-in workspace: navigation, workspace switcher and section routing. */
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import {
  Banknote, Briefcase, Clock, CreditCard, FileBarChart, FileInput, FileSpreadsheet, FolderKanban, GitCompareArrows, Handshake, Headset,
  LayoutDashboard, LifeBuoy, ListChecks, LogOut, Menu, Receipt, Settings as SettingsIcon, ShieldCheck, Sparkles, Table2, X, type LucideIcon,
} from "lucide-react";
import { api } from "../../lib/api";
import { Link, navigate, useLocation } from "../../lib/router";
import { useSession, type Me } from "../../lib/session";
import Logo from "../../ui/Logo";
import ThemeButton from "../../ui/ThemeButton";
import { EmptyState, PageLoading, useAction } from "../../ui/kit";

const Overview = lazy(() => import("./Overview"));
const CleaningWorkbench = lazy(() => import("../../features/CleaningWorkbench"));
const ReconcileStudio = lazy(() => import("../../features/ReconcileStudio"));
const data = () => import("./data");
const work = () => import("./work");
const sales = () => import("./sales");
const account = () => import("./account");
const Reports = lazy(() => data().then((m) => ({ default: m.Reports })));
const Trackers = lazy(() => data().then((m) => ({ default: m.Trackers })));
const Files = lazy(() => data().then((m) => ({ default: m.Files })));
const Projects = lazy(() => work().then((m) => ({ default: m.Projects })));
const Tasks = lazy(() => work().then((m) => ({ default: m.Tasks })));
const TimeSheet = lazy(() => work().then((m) => ({ default: m.TimeSheet })));
const Tickets = lazy(() => work().then((m) => ({ default: m.Tickets })));
const Clients = lazy(() => sales().then((m) => ({ default: m.Clients })));
const Deals = lazy(() => sales().then((m) => ({ default: m.Deals })));
const Invoices = lazy(() => sales().then((m) => ({ default: m.Invoices })));
const Forms = lazy(() => sales().then((m) => ({ default: m.Forms })));
const Subscription = lazy(() => account().then((m) => ({ default: m.Subscription })));
const Billing = lazy(() => account().then((m) => ({ default: m.Billing })));
const Settings = lazy(() => account().then((m) => ({ default: m.Settings })));
const Support = lazy(() => account().then((m) => ({ default: m.Support })));

type Item = [string, string, LucideIcon];

const NAV: { title: string; items: Item[] }[] = [
  { title: "", items: [["", "Overview", LayoutDashboard]] },
  { title: "Data", items: [["cleaning", "Data cleaning", Sparkles], ["reconciliation", "Reconciliation", GitCompareArrows], ["reports", "Reports", FileBarChart], ["trackers", "Trackers", Table2], ["files", "Files", FileSpreadsheet]] },
  { title: "Work", items: [["projects", "Projects", FolderKanban], ["tasks", "Tasks", ListChecks], ["time", "Time", Clock], ["tickets", "Service desk", Headset]] },
  { title: "Sales", items: [["clients", "Clients", Briefcase], ["deals", "Deals", Handshake], ["invoices", "Invoices", Receipt], ["forms", "Forms", FileInput]] },
  { title: "Account", items: [["subscription", "Subscription", CreditCard], ["billing", "Billing", Banknote], ["settings", "Settings", SettingsIcon], ["support", "Support", LifeBuoy]] },
];

const TITLES = new Map(NAV.flatMap((g) => g.items.map(([key, label]) => [key, label] as const)));

function section(key: string, id: string | undefined): ReactNode {
  switch (key) {
    case "": return <Overview />;
    case "cleaning": return <><h1 className="mb-4 text-2xl font-bold">Data cleaning</h1><CleaningWorkbench basePath="/app/cleaning" /></>;
    case "reconciliation":
      return (
        <>
          <h1 className="text-2xl font-bold">Reconciliation</h1>
          <p className="mb-4 mt-1 text-sm text-ink-3">Match two files here, or open the <Link className="text-link underline" to="/reconciliation-hub">Reconciliation Hub</Link> for bank, mailing, document and compliance workflows.</p>
          <ReconcileStudio />
        </>
      );
    case "reports": return <Reports id={id} />;
    case "trackers": return <Trackers id={id} />;
    case "files": return <Files />;
    case "projects": return <Projects id={id} />;
    case "tasks": return <Tasks />;
    case "time": return <TimeSheet />;
    case "tickets": return <Tickets id={id} />;
    case "clients": return <Clients id={id} />;
    case "deals": return <Deals />;
    case "invoices": return <Invoices id={id} />;
    case "forms": return <Forms id={id} />;
    case "subscription": return <Subscription />;
    case "billing": return <Billing />;
    case "settings": return <Settings />;
    case "support": return <Support id={id} />;
    default:
      return (
        <EmptyState title="Page not found">
          <Link className="btn btn-primary" to="/app">Back to overview</Link>
        </EmptyState>
      );
  }
}

function Sidebar({ current, onNavigate }: { current: string; onNavigate?: () => void }) {
  const { user } = useSession();
  return (
    <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 py-3">
      {NAV.map((group) => (
        <div key={group.title || "top"} className="mb-3">
          {group.title ? <p className="px-2 pb-1 text-2xs font-bold uppercase tracking-wider text-ink-3">{group.title}</p> : null}
          <ul className="space-y-0.5">
            {group.items.map(([key, label, Icon]) => (
              <li key={key}>
                <Link
                  to={key ? `/app/${key}` : "/app"}
                  onClick={onNavigate}
                  aria-current={current === key ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium ${current === key ? "bg-accent-tint text-link" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {user?.isPlatformAdmin ? (
        <Link to="/admin" onClick={onNavigate} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium text-ink-2 hover:bg-surface-2">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />Platform admin
        </Link>
      ) : null}
    </nav>
  );
}

function WorkspaceSwitcher() {
  const { me, setMe } = useSession();
  const { run } = useAction();
  if (!me?.orgs || me.orgs.length < 2) return <p className="truncate text-sm font-semibold">{me?.org?.name}</p>;
  return (
    <select
      className="input input-sm !w-auto max-w-56"
      aria-label="Workspace"
      value={me.org?.id}
      onChange={(e) => void run(async () => { setMe(await api<Me>("/auth/org", { method: "POST", body: { orgId: e.target.value } })); navigate("/app"); })}
    >
      {me.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}

export default function Shell() {
  const { pathname, search, hash } = useLocation();
  const { user, loading, backend, plan, me, refresh } = useSession();
  const [drawer, setDrawer] = useState(false);
  const [, , key = "", id] = pathname.split("/");

  useEffect(() => {
    if (!loading && backend && !user) navigate(`/login?next=${encodeURIComponent(pathname + search + hash)}`, { replace: true });
  }, [loading, backend, user, pathname, search, hash]);
  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    document.title = `${TITLES.get(key) ?? "Dashboard"} | MarqClean AI`;
  }, [key]);

  if (!loading && !backend) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <EmptyState title="The dashboard is not switched on yet" text="Accounts need the database connection. The free tools work without an account.">
          <Link className="btn btn-primary" to="/tools">Use the free tools</Link>
          <Link className="btn btn-secondary" to="/">Home</Link>
        </EmptyState>
      </div>
    );
  }
  if (loading || !user) return <PageLoading />;

  const signOut = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    await refresh();
    navigate("/");
  };

  return (
    <div className="min-h-screen lg:pl-60">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <Link to="/" className="flex h-16 items-center border-b border-line px-4" aria-label="MarqClean AI home"><Logo /></Link>
        <Sidebar current={key} />
      </aside>
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-[rgb(2_6_23/.5)]" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <div className="relative flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-4">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <Logo />
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close menu" onClick={() => setDrawer(false)}><X className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <Sidebar current={key} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      ) : null}
      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
        <button type="button" className="btn btn-ghost btn-sm btn-icon lg:hidden" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu className="h-5 w-5" aria-hidden="true" /></button>
        <WorkspaceSwitcher />
        <span className="badge badge-blue hidden sm:inline-flex">{plan.name}</span>
        {me?.role === "viewer" ? <span className="badge badge-amber">View only</span> : null}
        <div className="ml-auto flex items-center gap-1">
          <ThemeButton />
          <span className="hidden max-w-40 truncate text-sm text-ink-3 md:inline">{user.name}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void signOut()}><LogOut className="h-4 w-4" aria-hidden="true" /><span className="max-sm:sr-only">Sign out</span></button>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
        <Suspense key={me?.org?.id} fallback={<PageLoading />}>
          {section(key, id)}
        </Suspense>
      </main>
    </div>
  );
}
