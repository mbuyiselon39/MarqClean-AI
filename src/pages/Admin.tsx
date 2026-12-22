/** Platform administration: the MarqClean AI team's view of customers, sales and support. */
import { useEffect, useState } from "react";
import { PLANS } from "../../shared/plans";
import { ENQUIRY_STAGES, STAGE_LABELS } from "../../shared/enquiry";
import { api, errorMessage } from "../lib/api";
import { cents, date, dateTime, number, plural } from "../lib/format";
import { Link, navigate, useLocation } from "../lib/router";
import { useSession } from "../lib/session";
import Logo from "../ui/Logo";
import ThemeButton from "../ui/ThemeButton";
import { Badge, ConfirmButton, EmptyState, ErrorNotice, Modal, Notice, PageLoading, SelectField, Stat, Tabs, TextField, useAction, useApi } from "../ui/kit";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "enquiries", label: "Sales pipeline" },
  { key: "support", label: "Support" },
  { key: "workspaces", label: "Workspaces" },
  { key: "users", label: "Users" },
  { key: "billing", label: "Billing" },
  { key: "templates", label: "Templates" },
  { key: "activity", label: "Activity" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function Admin() {
  const { pathname } = useLocation();
  const { user, loading, backend } = useSession();
  const segment = pathname.split("/")[2] ?? "overview";
  const tab: TabKey = TABS.some((t) => t.key === segment) ? (segment as TabKey) : "overview";

  useEffect(() => {
    if (!loading && backend && !user) navigate(`/login?next=${encodeURIComponent(pathname)}`, { replace: true });
  }, [loading, backend, user, pathname]);
  useEffect(() => {
    document.title = "Platform admin | MarqClean AI";
  }, []);

  if (loading) return <PageLoading />;
  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <Link to="/app" aria-label="Back to the dashboard"><span className="sm:hidden"><Logo markOnly /></span><span className="hidden sm:block"><Logo /></span></Link>
          <span className="badge badge-amber">Platform admin</span>
          <div className="ml-auto flex items-center gap-2"><ThemeButton /><Link to="/app" className="btn btn-ghost btn-sm">Dashboard</Link></div>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6">
        {!backend || !user ? (
          <EmptyState title="Admin needs the database" text="Connect the database before using the admin tools." />
        ) : !user.isPlatformAdmin ? (
          <Claim />
        ) : (
          <>
            <Tabs label="Admin sections" tabs={[...TABS]} value={tab} onChange={(key) => navigate(key === "overview" ? "/admin" : `/admin/${key}`)} />
            <div className="mt-6">
              {tab === "overview" ? <Overview /> : null}
              {tab === "enquiries" ? <Enquiries /> : null}
              {tab === "support" ? <Desk /> : null}
              {tab === "workspaces" ? <Workspaces /> : null}
              {tab === "users" ? <Users /> : null}
              {tab === "billing" ? <BillingAdmin /> : null}
              {tab === "templates" ? <Products /> : null}
              {tab === "activity" ? <Activity /> : null}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Claim() {
  const { refresh } = useSession();
  const [token, setToken] = useState("");
  const { busy, run } = useAction();
  return (
    <div className="card card-pad mx-auto max-w-md">
      <h1 className="text-lg font-semibold">Administrator access</h1>
      <p className="mt-1 text-sm text-ink-3">Your account is not a platform administrator. If you set up this deployment, enter the ADMIN_SETUP_TOKEN to claim access.</p>
      <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("/admin/claim", { method: "POST", body: { token } }); await refresh(); }, "You are now an administrator"); }}>
        <TextField label="Setup token" type="password" required value={token} onChange={(e) => setToken(e.target.value)} />
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>Claim access</button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ Overview */

type OverviewData = {
  counts: { users: number; organisations: number; activeSubscriptions: number; mrrCents: number; revenueCents: number; openTickets: number; runs: number; downloads: number };
  enquiries: { stage: string; n: number; value: number }[];
  signups: { day: string; n: number }[];
};
type Status = { email: boolean; payments: string | null; appUrl: string; setupTokenSet: boolean; testSwitches: string[] };

function Overview() {
  const { data, error, loading, reload } = useApi<OverviewData>("/admin/overview");
  const status = useApi<Status>("/admin/status");
  if (loading && !data) return <PageLoading />;
  if (!data) return <ErrorNotice error={error} retry={reload} />;
  const c = data.counts;
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Users" value={number(c.users)} hint={plural(c.organisations, "workspace")} />
        <Stat label="Active subscriptions" value={number(c.activeSubscriptions)} hint={`${cents(c.mrrCents)} a month`} />
        <Stat label="Invoiced to date" value={cents(c.revenueCents)} />
        <Stat label="Open tickets" value={number(c.openTickets)} />
        <Stat label="Saved runs" value={number(c.runs)} />
        <Stat label="Template downloads" value={number(c.downloads)} />
        <Stat label="Sign-ups (30 days)" value={number(data.signups.reduce((s, d) => s + d.n, 0))} />
        <Stat label="Enquiries" value={number(data.enquiries.reduce((s, e) => s + e.n, 0))} />
      </div>
      {status.data ? (
        <section className="card card-pad" aria-labelledby="config-heading">
          <h2 id="config-heading" className="font-semibold">Deployment</h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <li>Email (Resend): <Badge tone={status.data.email ? "green" : "amber"}>{status.data.email ? "configured" : "not configured"}</Badge></li>
            <li>Payments (PayFast): <Badge tone={status.data.payments === "live" ? "green" : "amber"}>{status.data.payments ?? "not configured"}</Badge></li>
            <li>App URL: <span className="font-mono text-xs">{status.data.appUrl}</span></li>
            <li>Admin setup token: <Badge tone={status.data.setupTokenSet ? "amber" : undefined}>{status.data.setupTokenSet ? "still set" : "not set"}</Badge></li>
          </ul>
          {status.data.testSwitches.length ? <div className="mt-3"><Notice tone="error" title="Test switches are on">Remove {status.data.testSwitches.join(", ")} from the production environment.</Notice></div> : null}
          {status.data.setupTokenSet ? <p className="mt-3 text-xs text-ink-3">Once your administrators are set up, remove ADMIN_SETUP_TOKEN.</p> : null}
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Sales pipeline */

type Enquiry = {
  id: string; business_name: string; industry: string; contact_person: string; email: string; automation_type: string; current_process: string;
  business_problem: string; workload: string; desired_outcome: string; budget_range: string; timeline: string; stage: string; notes: string;
  value_cents: number | null; created_at: number; updated_at: number;
};

function Enquiries() {
  const { data, error, loading, reload } = useApi<{ items: Enquiry[] }>("/admin/enquiries");
  const [open, setOpen] = useState<Enquiry | null>(null);
  if (loading && !data) return <PageLoading />;
  if (!data) return <ErrorNotice error={error} retry={reload} />;
  return (
    <>
      {!data.items.length ? <EmptyState title="No enquiries yet" text="Automation enquiries and plan requests from the website appear here." /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ENQUIRY_STAGES.map((stage) => {
            const items = data.items.filter((e) => e.stage === stage);
            return (
              <section key={stage} className="rounded-lg bg-surface-2 p-2" aria-label={STAGE_LABELS[stage]}>
                <h2 className="flex justify-between px-1 py-1 text-xs font-bold uppercase text-ink-3">{STAGE_LABELS[stage]}<span>{items.length}</span></h2>
                <ul className="space-y-2">
                  {items.map((e) => (
                    <li key={e.id}>
                      <button type="button" className="card card-link w-full p-3 text-left" onClick={() => setOpen(e)}>
                        <span className="block text-sm font-semibold">{e.business_name}</span>
                        <span className="block text-xs text-ink-3">{e.automation_type}</span>
                        <span className="mt-1 block text-xs text-ink-3">{date(e.created_at)}{e.value_cents ? ` · ${cents(e.value_cents)}` : ""}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {open ? <EnquiryModal key={open.id} enquiry={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); void reload(); }} /> : null}
    </>
  );
}

function EnquiryModal({ enquiry, onClose, onSaved }: { enquiry: Enquiry; onClose: () => void; onSaved: () => void }) {
  const [stage, setStage] = useState(enquiry.stage);
  const [notes, setNotes] = useState(enquiry.notes ?? "");
  const [value, setValue] = useState(enquiry.value_cents === null ? "" : String(enquiry.value_cents / 100));
  const events = useApi<{ items: { detail: string; createdAt: number; author: string | null }[] }>(`/admin/enquiries/${enquiry.id}/events`);
  const { busy, run } = useAction();
  const save = () =>
    run(async () => {
      await api(`/admin/enquiries/${enquiry.id}`, { method: "PATCH", body: { stage, notes, valueCents: value.trim() ? Math.round(Number(value) * 100) : null } });
      onSaved();
    }, "Enquiry updated");
  const planRequest = enquiry.automation_type.startsWith("Plan request");
  const facts = ([
    ["Contact", `${enquiry.contact_person} (${enquiry.email})`], ["Industry", enquiry.industry], ["Type", enquiry.automation_type],
    ["Current process", enquiry.current_process], [planRequest ? "Message" : "Problem", enquiry.business_problem], ["Workload", enquiry.workload],
    ["Desired outcome", enquiry.desired_outcome], [planRequest ? "Price" : "Budget", enquiry.budget_range], ["Timeline", enquiry.timeline],
  ] as [string, string][]).filter(([, v]) => v); // plan requests leave the process questions blank
  return (
    <Modal
      wide
      open
      title={enquiry.business_name}
      onClose={onClose}
      footer={
        <>
          <a className="btn btn-secondary" href={`mailto:${enquiry.email}?subject=${encodeURIComponent(planRequest ? "Your MarqClean AI plan request" : "Your automation enquiry")}`}>Email</a>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save</button>
        </>
      }
    >
      <dl className="space-y-2 text-sm">
        {facts.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-ink-3">{k}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>)}
      </dl>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <SelectField label="Stage" options={ENQUIRY_STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] }))} value={stage} onChange={(e) => setStage(e.target.value)} />
        <TextField label="Estimated value (ZAR)" type="number" min={0} step="0.01" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <div className="mt-3"><TextField multiline label="Notes" value={notes} maxLength={8000} onChange={(e) => setNotes(e.target.value)} /></div>
      {events.data?.items.length ? (
        <ul className="mt-4 space-y-1 text-xs text-ink-3">
          {events.data.items.map((ev, i) => <li key={i}>{dateTime(ev.createdAt)} · {ev.author ?? "System"}: {ev.detail}</li>)}
        </ul>
      ) : null}
    </Modal>
  );
}

/* ------------------------------------------------------------------ Support */

type Ticket = { id: string; subject: string; status: string; category: string; priority: string; updatedAt: number; email: string; name: string };

function Desk() {
  const { data, error, loading, reload } = useApi<{ items: Ticket[] }>("/admin/support");
  const [open, setOpen] = useState<Ticket | null>(null);
  if (loading && !data) return <PageLoading />;
  if (!data) return <ErrorNotice error={error} retry={reload} />;
  return (
    <>
      {!data.items.length ? <EmptyState title="No support tickets" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Subject</th><th>From</th><th>Category</th><th>Status</th><th>Updated</th></tr></thead>
            <tbody>
              {data.items.map((t) => (
                <tr key={t.id}>
                  <td><button type="button" className="text-left font-semibold hover:text-link" onClick={() => setOpen(t)}>{t.subject}</button>{t.priority === "priority" ? <> <Badge tone="amber">priority</Badge></> : null}</td>
                  <td>{t.name}<span className="block text-xs text-ink-3">{t.email}</span></td>
                  <td>{t.category}</td>
                  <td><Badge tone={t.status === "open" ? "blue" : undefined}>{t.status}</Badge></td>
                  <td>{dateTime(t.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open ? <Reply key={open.id} ticket={open} onClose={() => setOpen(null)} onSent={() => { setOpen(null); void reload(); }} /> : null}
    </>
  );
}

function Reply({ ticket, onClose, onSent }: { ticket: Ticket; onClose: () => void; onSent: () => void }) {
  const { data } = useApi<{ messages: { fromStaff: number; body: string; createdAt: number }[] }>(`/admin/support/${ticket.id}`);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("pending");
  const { busy, run } = useAction();
  return (
    <Modal
      wide
      open
      title={ticket.subject}
      onClose={onClose}
      footer={
        <>
          <SelectInline value={status} onChange={setStatus} />
          <button type="button" className="btn btn-primary" disabled={busy || !message.trim()} onClick={() => void run(async () => { await api(`/admin/support/${ticket.id}/messages`, { method: "POST", body: { message, status } }); onSent(); }, "Reply sent")}>Send reply</button>
        </>
      }
    >
      <ol className="mb-4 max-h-72 space-y-2 overflow-y-auto">
        {data?.messages.map((m, i) => (
          <li key={i} className={`rounded-lg p-3 text-sm ${m.fromStaff ? "bg-accent-tint" : "bg-surface-2"}`}>
            <p className="text-xs text-ink-3">{m.fromStaff ? "Staff" : ticket.name} · {dateTime(m.createdAt)}</p>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
      </ol>
      <TextField multiline label="Reply" value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} />
    </Modal>
  );
}

function SelectInline({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="mr-auto flex items-center gap-2 text-sm">
      <span className="text-ink-3">Then mark as</span>
      <select className="input input-sm !w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="pending">Waiting for customer</option>
        <option value="open">Open</option>
        <option value="resolved">Resolved</option>
        <option value="closed">Closed</option>
      </select>
    </label>
  );
}

/* ------------------------------------------------------------------ Workspaces and users */

type Org = { id: string; name: string; industry: string | null; createdAt: number; owner: string; members: number; plan: string | null; runs: number };

function Workspaces() {
  const { data, error, loading, reload } = useApi<{ items: Org[] }>("/admin/organisations");
  const [target, setTarget] = useState<Org | null>(null);
  const [form, setForm] = useState({ plan: "enterprise", months: "12", amount: "" });
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  if (loading && !data) return <PageLoading />;
  if (!data) return <ErrorNotice error={error} retry={reload} />;

  const save = async () => {
    setState({ busy: true });
    try {
      await api(`/admin/organisations/${target!.id}/plan`, { method: "POST", body: { plan: form.plan, months: Number(form.months), ...(form.amount.trim() ? { amountCents: Math.round(Number(form.amount) * 100) } : {}) } });
      setTarget(null);
      setState({});
      await reload();
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  return (
    <>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Workspace</th><th>Owner</th><th>Plan</th><th className="num">Members</th><th className="num">Runs</th><th>Created</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id}>
                <td className="font-semibold">{o.name}<span className="block text-xs font-normal text-ink-3">{o.industry}</span></td>
                <td>{o.owner}</td>
                <td><Badge tone={o.plan ? "blue" : undefined}>{o.plan ?? "free"}</Badge></td>
                <td className="num">{number(o.members)}</td>
                <td className="num">{number(o.runs)}</td>
                <td>{date(o.createdAt)}</td>
                <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setState({}); setTarget(o); }}>Set plan</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal
        open={Boolean(target)}
        title={`Set plan for ${target?.name ?? ""}`}
        onClose={() => setTarget(null)}
        footer={<button type="button" className="btn btn-primary" disabled={state.busy} onClick={() => void save()}>Save plan</button>}
      >
        <p className="mb-3 text-sm text-ink-3">For EFT payments and Enterprise agreements. Card subscriptions must be cancelled first.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Plan" options={PLANS.map((p) => ({ value: p.key, label: p.name }))} value={form.plan} onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))} />
          <TextField label="Months" type="number" min={1} max={36} value={form.months} onChange={(e) => setForm((f) => ({ ...f, months: e.target.value }))} />
          <TextField label="Monthly amount (ZAR)" type="number" min={0} value={form.amount} placeholder="List price" onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
        </div>
        <div className="mt-3"><ErrorNotice error={state.error} /></div>
      </Modal>
    </>
  );
}

type AdminUser = { id: string; email: string; name: string; verifiedAt: number | null; isAdmin: number; disabledAt: number | null; createdAt: number; workspaces: number };

function Users() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setSearch(q), 300);
    return () => window.clearTimeout(t);
  }, [q]);
  const { data, error, reload } = useApi<{ items: AdminUser[] }>(`/admin/users?q=${encodeURIComponent(search)}`);
  const { user } = useSession();
  const { run } = useAction();
  return (
    <div className="space-y-3">
      <div className="max-w-sm"><TextField label="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} type="search" /></div>
      <ErrorNotice error={error} retry={reload} />
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>User</th><th>Verified</th><th className="num">Workspaces</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {data?.items.map((u) => (
              <tr key={u.id}>
                <td className="font-semibold">{u.name}{u.isAdmin ? <> <Badge tone="amber">admin</Badge></> : null}{u.disabledAt ? <> <Badge tone="red">disabled</Badge></> : null}<span className="block text-xs font-normal text-ink-3">{u.email}</span></td>
                <td>{u.verifiedAt ? "Yes" : "No"}</td>
                <td className="num">{u.workspaces}</td>
                <td>{date(u.createdAt)}</td>
                <td className="text-right">
                  {u.id !== user?.id ? (
                    <ConfirmButton className="btn btn-ghost btn-sm" message={u.disabledAt ? `Let ${u.email} sign in again?` : `${u.email} will be signed out and unable to sign in.`} confirmLabel={u.disabledAt ? "Enable" : "Disable"} onConfirm={() => run(async () => { await api(`/admin/users/${u.id}`, { method: "PATCH", body: { disabled: !u.disabledAt } }); await reload(); }, "Saved")}>
                      {u.disabledAt ? "Enable" : "Disable"}
                    </ConfirmButton>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Billing */

type Sub = { id: string; organisation: string; plan: string; status: string; provider: string; amountCents: number; periodEnd: number | null; createdAt: number };
type Payment = { id: string; organisation: string | null; status: string; amountCents: number; reference: string | null; createdAt: number; invoice: string | null };

function BillingAdmin() {
  const subs = useApi<{ items: Sub[] }>("/admin/subscriptions");
  const payments = useApi<{ items: Payment[] }>("/admin/payments");
  const { busy, run } = useAction();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-3">Renewals that have not been confirmed are marked past due when the customer next visits, or with this check.</p>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void run(async () => { await api("/admin/billing-checks", { method: "POST" }); await subs.reload(); }, "Billing checks complete")}>Run billing checks</button>
      </div>
      <section aria-labelledby="subs-heading">
        <h2 id="subs-heading" className="mb-2 font-semibold">Subscriptions</h2>
        <ErrorNotice error={subs.error} />
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Workspace</th><th>Plan</th><th>Status</th><th>Provider</th><th className="num">Amount</th><th>Period end</th></tr></thead>
            <tbody>
              {subs.data?.items.map((s) => (
                <tr key={s.id}><td>{s.organisation}</td><td>{s.plan}</td><td><Badge tone={s.status === "active" ? "green" : s.status === "past_due" ? "red" : undefined}>{s.status}</Badge></td><td>{s.provider}</td><td className="num">{cents(s.amountCents)}</td><td>{date(s.periodEnd)}</td></tr>
              ))}
              {subs.data && !subs.data.items.length ? <tr><td colSpan={6} className="text-center text-ink-3">No subscriptions yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="pay-heading">
        <h2 id="pay-heading" className="mb-2 font-semibold">Payment events</h2>
        <ErrorNotice error={payments.error} />
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>When</th><th>Workspace</th><th>Status</th><th className="num">Amount</th><th>Invoice</th><th>PayFast reference</th></tr></thead>
            <tbody>
              {payments.data?.items.map((p) => (
                <tr key={p.id}><td>{dateTime(p.createdAt)}</td><td>{p.organisation}</td><td>{p.status}</td><td className="num">{cents(p.amountCents)}</td><td>{p.invoice}</td><td className="font-mono text-xs">{p.reference}</td></tr>
              ))}
              {payments.data && !payments.data.items.length ? <tr><td colSpan={6} className="text-center text-ink-3">No payments yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Templates */

type Product = { id: string; slug: string; name: string; kind: string; priceCents: number; active: number; downloads: number; sales: number };

function Products() {
  const { data, error, loading, reload } = useApi<{ items: Product[] }>("/admin/products");
  if (loading && !data) return <PageLoading />;
  if (!data) return <ErrorNotice error={error} retry={reload} />;
  return (
    <div className="card table-wrap">
      <table className="table">
        <thead><tr><th>Template</th><th className="num">Downloads</th><th className="num">Sales</th><th>Price (ZAR, 0 = free)</th><th>Available</th><th><span className="sr-only">Save</span></th></tr></thead>
        <tbody>{data.items.map((p) => <ProductRow key={`${p.id}-${p.priceCents}-${p.active}`} product={p} onSaved={reload} />)}</tbody>
      </table>
    </div>
  );
}

function ProductRow({ product, onSaved }: { product: Product; onSaved: () => void }) {
  const [price, setPrice] = useState(String(product.priceCents / 100));
  const [active, setActive] = useState(Boolean(product.active));
  const { busy, run } = useAction();
  return (
    <tr>
      <td className="font-semibold">{product.name}</td>
      <td className="num">{number(product.downloads)}</td>
      <td className="num">{number(product.sales)}</td>
      <td><input className="input input-sm !w-28" type="number" min={0} step="0.01" aria-label={`Price for ${product.name}`} value={price} onChange={(e) => setPrice(e.target.value)} /></td>
      <td><input type="checkbox" aria-label={`${product.name} available`} checked={active} onChange={(e) => setActive(e.target.checked)} /></td>
      <td><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void run(async () => { await api(`/admin/products/${product.id}`, { method: "PATCH", body: { priceCents: Math.round(Number(price || 0) * 100), active } }); onSaved(); }, "Saved")}>Save</button></td>
    </tr>
  );
}

/* ------------------------------------------------------------------ Activity */

function Activity() {
  const audit = useApi<{ items: { id: string; action: string; entity: string | null; detail: string | null; ip: string | null; createdAt: number; email: string | null; organisation: string | null }[] }>("/admin/audit");
  const emails = useApi<{ items: { id: string; toEmail: string; template: string; subject: string; status: string; error: string | null; createdAt: number }[] }>("/admin/emails");
  return (
    <div className="space-y-6">
      <section aria-labelledby="audit-heading">
        <h2 id="audit-heading" className="mb-2 font-semibold">Audit log</h2>
        <ErrorNotice error={audit.error} />
        <div className="card table-wrap max-h-[32rem] overflow-y-auto">
          <table className="table">
            <thead><tr><th>When</th><th>Action</th><th>Who</th><th>Workspace</th><th>IP</th></tr></thead>
            <tbody>
              {audit.data?.items.map((a) => (
                <tr key={a.id}><td>{dateTime(a.createdAt)}</td><td title={a.detail ?? undefined}>{a.action}</td><td>{a.email}</td><td>{a.organisation}</td><td className="font-mono text-xs">{a.ip}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="emails-heading">
        <h2 id="emails-heading" className="mb-2 font-semibold">Email outbox</h2>
        <ErrorNotice error={emails.error} />
        <div className="card table-wrap max-h-[32rem] overflow-y-auto">
          <table className="table">
            <thead><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th></tr></thead>
            <tbody>
              {emails.data?.items.map((m) => (
                <tr key={m.id}><td>{dateTime(m.createdAt)}</td><td>{m.toEmail}</td><td>{m.subject}</td><td><Badge tone={m.status === "sent" ? "green" : m.status === "failed" ? "red" : "amber"}>{m.status}</Badge>{m.error ? <span className="block text-xs text-ink-3">{m.error}</span> : null}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
