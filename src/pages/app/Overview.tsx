/** Dashboard home: usage, work that needs attention, insights and recent runs. */
import { FileBarChart, GitCompareArrows, LoaderCircle, Sparkles } from "lucide-react";
import { DEAL_STAGES, INVOICE_STATUSES } from "../../../shared/records";
import { api } from "../../lib/api";
import { dateTime, money, number, plural } from "../../lib/format";
import { Link } from "../../lib/router";
import { useSession } from "../../lib/session";
import { Badge, ErrorNotice, PageHead, PageLoading, Progress, Stat, useAction, useApi } from "../../ui/kit";
import { VerifyBanner } from "./account";
import { useRecords } from "./records";

type Insights = {
  projects: { status: string; health: string; n: number }[];
  tasks: { open: number | null; overdue: number | null };
  time: { total: number; billable: number; unbilled: number };
  deals: { stage: string; n: number; value: number }[];
  tickets: { priority: string; n: number; overdue: number | null }[];
  invoices: { currency: string; outstanding: number; overdue: number; paid: number }[];
  runs: { tool: string; n: number; rows: number }[];
  reconciliation: { exceptions: number; matched: number };
};

type Run = { id: string; tool: string; name: string; rows: number; createdAt: number; fileName: string; reportId: string | null };

function Bars({ items, format }: { items: { label: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="mt-3 space-y-2">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex justify-between gap-2 text-xs"><span className="text-ink-2">{item.label}</span><span className="tabular-nums text-ink-3">{format(item.value)}</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-pill bg-surface-2"><div className="h-full rounded-pill bg-accent" style={{ width: `${(item.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export default function Overview() {
  const { me, user, plan, canWrite, refresh } = useSession();
  const insights = useApi<Insights>("/insights");
  const runs = useApi<{ items: Run[] }>("/runs");
  const clients = useRecords("company");
  const { busy, run } = useAction();
  const data = insights.data;
  const currency = me?.org?.currency ?? "ZAR";
  const hasSample = clients.items.some((c) => c.sample);
  const isNew = !clients.loading && !clients.items.length && runs.data && !runs.data.items.length;
  const showInsights = plan.features.includes("dashboards") || hasSample;

  const reloadAll = async () => {
    await Promise.all([insights.reload(), runs.reload(), clients.reload(), refresh()]);
  };

  const openTickets = data?.tickets.reduce((s, t) => s + t.n, 0) ?? 0;
  const zar = data?.invoices.find((i) => i.currency === currency);
  const usage = me?.usage;

  return (
    <div className="space-y-6">
      <PageHead
        title={`Welcome, ${user?.name.split(" ")[0] ?? ""}`}
        subtitle={me?.org?.name}
        actions={
          <>
            <Link to="/app/cleaning" className="btn btn-primary btn-sm"><Sparkles className="h-4 w-4" aria-hidden="true" />Clean a file</Link>
            <Link to="/app/reconciliation" className="btn btn-secondary btn-sm"><GitCompareArrows className="h-4 w-4" aria-hidden="true" />Reconcile</Link>
          </>
        }
      />
      {!user?.emailVerified ? <VerifyBanner /> : null}

      {canWrite && (isNew || hasSample) ? (
        <section className="card card-pad flex flex-wrap items-center justify-between gap-3 border-accent" aria-labelledby="demo-heading">
          <div>
            <h2 id="demo-heading" className="font-semibold">{hasSample ? "You are exploring sample data" : "New here? Start with a demo"}</h2>
            <p className="text-sm text-ink-3">{hasSample ? "Sample records are labelled. Remove them when you are ready; your own records are kept." : "Load clearly labelled sample clients, projects, invoices and tickets to see how everything fits together."}</p>
          </div>
          <button type="button" className={hasSample ? "btn btn-secondary" : "btn btn-primary"} disabled={busy} onClick={() => void run(async () => { await api("/sample-data", { method: hasSample ? "DELETE" : "POST" }); await reloadAll(); }, hasSample ? "Sample data removed" : "Sample data loaded")}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {hasSample ? "Remove sample data" : "Load sample data"}
          </button>
        </section>
      ) : null}

      <ErrorNotice error={insights.error} retry={insights.reload} />
      {!data && insights.loading ? <PageLoading /> : null}
      {data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Open tasks" value={number(data.tasks.open ?? 0)} hint={`${number(data.tasks.overdue ?? 0)} overdue`} tone={data.tasks.overdue ? "amber" : undefined} />
          <Stat label="Open requests" value={number(openTickets)} hint={`${number(data.tickets.reduce((s, t) => s + (t.overdue ?? 0), 0))} past due`} />
          <Stat label={`Outstanding (${currency})`} value={money((zar?.outstanding ?? 0) / 100, currency)} hint={`${money((zar?.overdue ?? 0) / 100, currency)} overdue`} tone={zar?.overdue ? "red" : undefined} />
          <Stat label="Reconciliation exceptions" value={number(data.reconciliation.exceptions)} hint={`${plural(data.reconciliation.matched, "line")} matched`} tone="blue" />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card card-pad" aria-labelledby="usage-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="usage-heading" className="font-semibold">Plan usage</h2>
            <Link to="/app/subscription" className="text-sm font-semibold text-link">{plan.name} plan</Link>
          </div>
          {usage ? (
            <div className="mt-4 space-y-3">
              <Progress label="Saved runs this month" value={usage.runs} max={plan.limits.runsPerMonth} />
              <Progress label="Saved reports" value={usage.reports} max={plan.limits.savedReports} />
              <Progress label="Trackers" value={usage.trackers} max={plan.limits.trackers} />
              <Progress label="Projects" value={usage.projects} max={plan.limits.projects} />
              {plan.limits.members > 1 ? <Progress label="Team members" value={usage.members} max={plan.limits.members} /> : null}
            </div>
          ) : null}
        </section>
        <section className="card card-pad" aria-labelledby="runs-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="runs-heading" className="font-semibold">Recent runs</h2>
            <Link to="/app/reports" className="text-sm font-semibold text-link">All reports</Link>
          </div>
          {runs.data?.items.length ? (
            <ul className="mt-2 divide-y divide-line">
              {runs.data.items.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.reportId ? <Link className="hover:text-link" to={`/app/reports/${r.reportId}`}>{r.name}</Link> : r.name}</p>
                    <p className="truncate text-xs text-ink-3">{r.fileName} · {plural(r.rows, "row")} · {dateTime(r.createdAt)}</p>
                  </div>
                  <Badge tone={r.tool === "reconciliation" ? "blue" : "green"}>{r.tool}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm text-ink-3"><FileBarChart className="h-4 w-4" aria-hidden="true" />Saved cleaning and reconciliation runs appear here.</p>
          )}
        </section>
      </div>

      {data && showInsights ? (
        <section aria-labelledby="insights-heading">
          <h2 id="insights-heading" className="mb-3 flex items-center gap-2 text-lg font-semibold">Business insights{plan.features.includes("dashboards") ? null : <Badge tone="amber">Preview with sample data</Badge>}</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card card-pad">
              <h3 className="text-sm font-semibold">Pipeline by stage</h3>
              <Bars items={DEAL_STAGES.map((s) => ({ label: s.label, value: (data.deals.find((d) => d.stage === s.value)?.value ?? 0) / 100 }))} format={(v) => money(v, currency, 0)} />
            </div>
            <div className="card card-pad">
              <h3 className="text-sm font-semibold">Money ({currency})</h3>
              <Bars items={[{ label: INVOICE_STATUSES[2].label, value: (zar?.paid ?? 0) / 100 }, { label: "Outstanding", value: (zar?.outstanding ?? 0) / 100 }, { label: "Overdue", value: (zar?.overdue ?? 0) / 100 }]} format={(v) => money(v, currency, 0)} />
              <p className="mt-3 text-xs text-ink-3">Unbilled time: {money(data.time.unbilled, currency)}</p>
            </div>
            <div className="card card-pad">
              <h3 className="text-sm font-semibold">Projects by health</h3>
              <Bars items={[["On track", "on_track"], ["At risk", "at_risk"], ["Off track", "off_track"]].map(([label, key]) => ({ label, value: data.projects.filter((p) => p.health === key && p.status !== "completed").reduce((s, p) => s + p.n, 0) }))} format={(v) => number(v)} />
              <p className="mt-3 text-xs text-ink-3">{number(data.time.total, 1)} hours logged this month, {number(data.time.billable, 1)} billable</p>
            </div>
          </div>
        </section>
      ) : data ? (
        <section className="card card-pad flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-2">Pipeline, cash and project health insights are included from the Business plan.</p>
          <Link to="/app/subscription" className="btn btn-secondary btn-sm">View plans</Link>
        </section>
      ) : null}
    </div>
  );
}
