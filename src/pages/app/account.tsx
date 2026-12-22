/** Plan selection, billing, settings, team and support. */
import { useEffect, useState } from "react";
import { Download, LifeBuoy, Plus, Send } from "lucide-react";
import { deriveAuthKey, MIN_PASSWORD_LENGTH, passwordProblem } from "../../../shared/kdf";
import { formatLimit, formatPlanPrice, planByKey, type PlanKey } from "../../../shared/plans";
import { CURRENCIES } from "../../../shared/records";
import { api, errorMessage, postToGateway } from "../../lib/api";
import { cents, date, dateTime, plural } from "../../lib/format";
import { changeVerb, enquiryPath, isPaidPlanKey, type EnquiryPlanKey } from "../../lib/plan-links";
import { Link, navigate, useLocation } from "../../lib/router";
import { useSession } from "../../lib/session";
import PricingCards from "../../site/PricingCards";
import { Badge, ConfirmButton, EmptyState, ErrorNotice, Modal, Notice, PageHead, PageLoading, SelectField, Spinner, TextField, useAction, useApi, useToast } from "../../ui/kit";
import { back } from "./work";

/* ------------------------------------------------------------------ Subscription */

export function Subscription() {
  const { me, plan, isAdmin } = useSession();
  const { search } = useLocation();
  const requested = new URLSearchParams(search).get("plan");
  const [selected, setSelected] = useState<PlanKey | null>(isPaidPlanKey(requested) ? requested : null);
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  const payments = me?.config?.payments;
  const cancelled = me?.subscription?.status === "cancelled";

  // Follow the address if a plan is chosen while this page is already open.
  useEffect(() => {
    if (isPaidPlanKey(requested)) setSelected(requested);
  }, [requested]);

  const checkout = async (key: PlanKey) => {
    setState({ busy: true });
    try {
      postToGateway(await api<{ action: string; fields: Record<string, string> }>("/billing/checkout", { method: "POST", body: { plan: key } }));
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  const choose = (key: PlanKey) => {
    setSelected(key);
    setState({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const target = selected && isPaidPlanKey(selected) ? planByKey(selected) : null;
  const alreadyOn = target && target.key === plan.key && !cancelled;
  const verb = target && target.key === plan.key ? "Resubscribe to" : changeVerb(plan.key, target?.key ?? "free");

  return (
    <div className="space-y-6">
      <PageHead title="Subscription" subtitle={<>You are on the <strong>{plan.name}</strong> plan.</>} actions={<Link to="/app/billing" className="btn btn-secondary btn-sm">Billing history</Link>} />
      {payments === "sandbox" ? <Notice tone="warning" title="Test mode">Payments are in PayFast sandbox mode. No real money moves.</Notice> : null}
      {!payments && !target ? <Notice tone="info">Online payments are not set up yet. <Link className="text-link underline" to="/contact">Contact us</Link> to activate a paid plan.</Notice> : null}
      {target ? (
        <section className="card card-pad !border-accent shadow-2" aria-labelledby="chosen-plan">
          {alreadyOn ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="chosen-plan" className="font-semibold">You are already on the {target.name} plan</h2>
              <Link to="/app/billing" className="btn btn-secondary">Manage billing</Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 max-w-2xl">
                <h2 id="chosen-plan" className="text-lg font-semibold">{verb} {target.name} for {formatPlanPrice(target.priceCents)} a month</h2>
                <p className="mt-1 text-sm text-ink-2">
                  {formatLimit(target.limits.rowsPerRun)} rows per run · {formatLimit(target.limits.runsPerMonth)} saved runs a month · {plural(target.limits.members, "team member")}
                </p>
                <p className="mt-1 text-sm text-ink-3">
                  {payments
                    ? `You will confirm payment on PayFast. The subscription renews monthly until you cancel.${plan.priceCents ? " A new monthly period starts when you pay, and unused days on your current plan are not credited." : ""}`
                    : "Card payments are not set up yet. Send a request and we will activate the plan for you."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Not now</button>
                {payments ? (
                  <button type="button" className="btn btn-primary" disabled={state.busy || !isAdmin} onClick={() => void checkout(target.key)}>{state.busy ? <Spinner label="Opening PayFast" /> : "Continue to payment"}</button>
                ) : (
                  <Link to={enquiryPath(target.key as EnquiryPlanKey)} className="btn btn-primary">Request activation</Link>
                )}
              </div>
            </div>
          )}
        </section>
      ) : null}
      {!isAdmin ? <Notice tone="info">Only a workspace owner or admin can change the plan.</Notice> : null}
      <ErrorNotice error={state.error} />
      <PricingCards onSelect={choose} />
    </div>
  );
}

/* ------------------------------------------------------------------ Billing */

type BillingData = {
  plan: PlanKey;
  subscription: { status: string; plan_key: string; current_period_end: number | null; cancel_at_period_end: number; provider: string; amount_cents: number } | null;
  paymentsMode: "live" | "sandbox" | null;
  invoices: { number: string; description: string; amount_cents: number; currency: string; status: string; issued_at: number }[];
  payments: { status: string; amount_cents: number; created_at: number; provider_payment_id: string | null }[];
};

export function Billing() {
  const { search } = useLocation();
  const result = new URLSearchParams(search).get("payment");
  const { isAdmin, refresh } = useSession();
  const { data, loading, error, reload } = useApi<BillingData>("/billing");
  const { busy, run } = useAction();

  // PayFast confirms in the background, so check again shortly after returning.
  useEffect(() => {
    if (result !== "success") return;
    const timers = [3000, 10000].map((ms) => window.setTimeout(() => { void reload(); void refresh(); }, ms));
    return () => timers.forEach(window.clearTimeout);
  }, [result, reload, refresh]);

  if (loading && !data) return <PageLoading />;
  const sub = data?.subscription;
  const plan = planByKey(data?.plan ?? "free");

  return (
    <div className="space-y-6">
      <PageHead title="Billing" actions={<Link to="/app/subscription" className="btn btn-primary btn-sm">Change plan</Link>} />
      {result === "success" ? <Notice tone="success" title="Thank you">Your payment was submitted. Your plan updates as soon as PayFast confirms it, usually within a minute.</Notice> : null}
      {result === "cancelled" ? <Notice tone="info">The payment was cancelled. Nothing was charged.</Notice> : null}
      <ErrorNotice error={error} retry={reload} />
      {data ? (
        <section className="card card-pad flex flex-wrap items-center justify-between gap-4" aria-labelledby="current-plan">
          <div>
            <h2 id="current-plan" className="font-semibold">{plan.name} plan{plan.priceCents ? `, ${formatPlanPrice(plan.priceCents)} a month` : ""}</h2>
            <p className="mt-1 text-sm text-ink-3">
              {!sub ? "No paid subscription." : sub.status === "cancelled" ? `Cancelled. Access continues until ${date(sub.current_period_end)}.` : sub.status === "past_due" ? "The last renewal did not go through. Update payment by choosing your plan again." : `Renews on ${date(sub.current_period_end)}.`}
            </p>
          </div>
          {sub && sub.status !== "cancelled" && isAdmin ? (
            <ConfirmButton className="btn btn-danger btn-sm" confirmLabel="Cancel subscription" message={`Your ${plan.name} plan stays active until ${date(sub.current_period_end)}, then moves to Free.`} onConfirm={() => run(async () => { await api("/billing/cancel", { method: "POST" }); await reload(); await refresh(); }, "Subscription cancelled")}>
              {busy ? "Cancelling" : "Cancel subscription"}
            </ConfirmButton>
          ) : null}
        </section>
      ) : null}
      {data && !isAdmin ? <Notice tone="info">Invoices are visible to workspace owners and admins.</Notice> : null}
      {data && isAdmin ? (
        <section aria-labelledby="invoices-heading">
          <h2 id="invoices-heading" className="mb-2 text-lg font-semibold">Invoices</h2>
          {data.invoices.length ? (
            <div className="card table-wrap">
              <table className="table">
                <thead><tr><th>Number</th><th>Description</th><th>Date</th><th className="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {data.invoices.map((inv) => (
                    <tr key={inv.number}><td className="font-semibold">{inv.number}</td><td>{inv.description}</td><td>{date(inv.issued_at)}</td><td className="num">{cents(inv.amount_cents, inv.currency)}</td><td><Badge tone="green">{inv.status}</Badge></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-sm text-ink-3">No invoices yet.</p>}
        </section>
      ) : null}
      {data?.payments.length ? (
        <section aria-labelledby="payments-heading">
          <h2 id="payments-heading" className="mb-2 text-lg font-semibold">Payment activity</h2>
          <ul className="card divide-y divide-line text-sm">
            {data.payments.map((p, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-2">
                <span>{dateTime(p.created_at)}</span>
                <span className="tabular-nums">{cents(p.amount_cents)}</span>
                <Badge tone={p.status === "COMPLETE" ? "green" : "amber"}>{p.status.toLowerCase()}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Settings */

export function Settings() {
  const { me, user } = useSession();
  if (!me || !user) return <PageLoading />;
  return (
    <div className="space-y-6">
      <PageHead title="Settings" subtitle="Your profile, workspace, team and data." />
      {!user.emailVerified ? <VerifyBanner /> : null}
      <ProfileCard />
      <WorkspaceCard />
      <TeamCard />
      <PasswordCard />
      <DataCard />
    </div>
  );
}

export function VerifyBanner() {
  const { user, me } = useSession();
  const toast = useToast();
  const [link, setLink] = useState("");
  const send = async () => {
    try {
      const r = await api<{ sent?: boolean; alreadyVerified?: boolean; devLink?: string }>("/auth/resend-verification", { method: "POST" });
      if (r.devLink) setLink(r.devLink);
      toast(r.alreadyVerified ? "Already verified" : r.sent ? "Verification email sent" : "Email is not set up yet", r.sent || r.alreadyVerified ? "success" : "info");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };
  if (!me?.config?.email && !link) return null;
  return (
    <Notice tone="warning" title="Confirm your email address" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void send()}>Resend email</button>}>
      We sent a link to {user?.email}.{link ? <> <a className="text-link underline" href={link}>Development link</a></> : null}
    </Notice>
  );
}

function ProfileCard() {
  const { user, refresh } = useSession();
  const [name, setName] = useState(user?.name ?? "");
  const { busy, run } = useAction();
  return (
    <section className="card card-pad" aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="font-semibold">Profile</h2>
      <form className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("/account", { method: "PATCH", body: { name } }); await refresh(); }, "Profile saved"); }}>
        <TextField label="Your name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Email address" value={user?.email ?? ""} readOnly disabled />
        <button type="submit" className="btn btn-primary" disabled={busy}>Save</button>
      </form>
    </section>
  );
}

function WorkspaceCard() {
  const { me, isAdmin, refresh } = useSession();
  const [form, setForm] = useState({ name: me?.org?.name ?? "", industry: me?.org?.industry ?? "", currency: me?.org?.currency ?? "ZAR" });
  const { busy, run } = useAction();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  useEffect(() => {
    setForm({ name: me?.org?.name ?? "", industry: me?.org?.industry ?? "", currency: me?.org?.currency ?? "ZAR" });
  }, [me?.org?.id, me?.org?.name, me?.org?.industry, me?.org?.currency]);
  return (
    <section className="card card-pad" aria-labelledby="workspace-heading">
      <h2 id="workspace-heading" className="font-semibold">Workspace</h2>
      <form className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_10rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("/org", { method: "PATCH", body: form }); await refresh(); }, "Workspace saved"); }}>
        <TextField label="Business name" required maxLength={120} value={form.name} onChange={set("name")} disabled={!isAdmin} />
        <TextField label="Industry" maxLength={80} value={form.industry} onChange={set("industry")} disabled={!isAdmin} />
        <SelectField label="Currency" options={CURRENCIES} value={form.currency} onChange={set("currency")} disabled={!isAdmin} />
        <button type="submit" className="btn btn-primary" disabled={busy || !isAdmin}>Save</button>
      </form>
    </section>
  );
}

type Members = {
  members: { id: string; role: string; name: string; email: string; joinedAt: number; isSelf: number }[];
  invites: { id: string; email: string; role: string; expiresAt: number }[];
};

function TeamCard() {
  const { plan, isAdmin, me } = useSession();
  const { data, error, reload } = useApi<Members>("/org/members");
  const [form, setForm] = useState({ email: "", role: "member" });
  const [invite, setInvite] = useState<{ url: string; emailed: boolean } | null>(null);
  const { busy, run } = useAction();
  const toast = useToast();
  const owner = me?.role === "owner";
  const used = (data?.members.length ?? 1) + (data?.invites.length ?? 0);
  const canInvite = isAdmin && plan.limits.members > 1;

  return (
    <section className="card card-pad" aria-labelledby="team-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="team-heading" className="font-semibold">Team</h2>
        <p className="text-xs text-ink-3">{used} of {plan.limits.members >= 1_000_000_000 ? "unlimited" : plan.limits.members} seats on {plan.name}</p>
      </div>
      <ErrorNotice error={error} retry={reload} />
      <ul className="mt-3 divide-y divide-line">
        {data?.members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{m.name}{m.isSelf ? <span className="font-normal text-ink-3"> (you)</span> : null}</p>
              <p className="truncate text-xs text-ink-3">{m.email}</p>
            </div>
            <div className="flex items-center gap-2">
              {owner && m.role !== "owner" ? (
                <select className="input input-sm !w-auto" aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => void run(async () => { await api(`/org/members/${m.id}`, { method: "PATCH", body: { role: e.target.value } }); await reload(); }, "Role updated")}>
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                </select>
              ) : <Badge>{m.role}</Badge>}
              {isAdmin && m.role !== "owner" && !m.isSelf ? (
                <ConfirmButton message={`${m.name} will lose access to this workspace.`} confirmLabel="Remove" onConfirm={() => run(async () => { await api(`/org/members/${m.id}`, { method: "DELETE" }); await reload(); }, "Member removed")}>Remove</ConfirmButton>
              ) : null}
            </div>
          </li>
        ))}
        {data?.invites.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p className="text-sm">{i.email}</p>
              <p className="text-xs text-ink-3">Invited as {i.role}, expires {date(i.expiresAt)}</p>
            </div>
            {isAdmin ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => void run(async () => { await api(`/org/invites/${i.id}`, { method: "DELETE" }); await reload(); }, "Invitation withdrawn")}>Withdraw</button> : null}
          </li>
        ))}
      </ul>
      {canInvite ? (
        <form
          className="mt-3 grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              setInvite(await api<{ url: string; emailed: boolean }>("/org/invites", { method: "POST", body: form }));
              setForm({ email: "", role: "member" });
              await reload();
            });
          }}
        >
          <TextField label="Invite by email" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <SelectField label="Role" options={[{ value: "admin", label: "Admin" }, { value: "member", label: "Member" }, { value: "viewer", label: "Viewer" }]} value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} />
          <button type="submit" className="btn btn-primary" disabled={busy}>Invite</button>
        </form>
      ) : plan.limits.members <= 1 ? (
        <p className="mt-3 text-sm text-ink-3">Team members are available from the Business plan. <Link className="text-link underline" to="/app/subscription">View plans</Link></p>
      ) : null}
      {invite ? (
        <div className="mt-3">
          <Notice tone="success" title={invite.emailed ? "Invitation sent" : "Share this invitation link"}>
            <span className="break-all">{invite.url}</span>
            <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={async () => { await navigator.clipboard?.writeText(invite.url).catch(() => undefined); toast("Copied"); }}>Copy link</button>
          </Notice>
        </div>
      ) : null}
    </section>
  );
}

function PasswordCard() {
  const { user } = useSession();
  const [form, setForm] = useState({ current: "", next: "" });
  const [error, setError] = useState("");
  const { busy, run } = useAction();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(form.next, user?.email ?? "");
    if (problem) return setError(problem);
    setError("");
    void run(async () => {
      const [currentKey, newKey] = await Promise.all([deriveAuthKey(form.current, user!.email), deriveAuthKey(form.next, user!.email)]);
      await api("/account/password", { method: "POST", body: { currentKey, newKey } });
      setForm({ current: "", next: "" });
    }, "Password changed. Other sessions were signed out.");
  };
  return (
    <section className="card card-pad" aria-labelledby="password-heading">
      <h2 id="password-heading" className="font-semibold">Password</h2>
      <form className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={submit}>
        <input type="email" autoComplete="username" value={user?.email ?? ""} readOnly className="hidden" />
        <TextField label="Current password" type="password" autoComplete="current-password" required value={form.current} onChange={(e) => setForm((f) => ({ ...f, current: e.target.value }))} />
        <TextField label="New password" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} value={form.next} onChange={(e) => setForm((f) => ({ ...f, next: e.target.value }))} />
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving" : "Change"}</button>
      </form>
      {error ? <p className="field-error">{error}</p> : null}
    </section>
  );
}

function DataCard() {
  const { user, refresh } = useSession();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  const remove = async () => {
    setState({ busy: true });
    try {
      const key = await deriveAuthKey(password, user!.email);
      await api("/account/delete", { method: "POST", body: { key, confirm } });
      await refresh();
      navigate("/");
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };
  return (
    <section className="card card-pad" aria-labelledby="data-heading">
      <h2 id="data-heading" className="font-semibold">Your data</h2>
      <p className="mt-1 text-sm text-ink-3">Download a copy of your workspace information, or delete your account. See the <Link className="text-link underline" to="/privacy">Privacy Policy</Link>.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a className="btn btn-secondary btn-sm" href="/api/account/export" download="marqclean-export.json"><Download className="h-4 w-4" aria-hidden="true" />Export data</a>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => setOpen(true)}>Delete account</button>
      </div>
      <Modal
        title="Delete your account"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Keep account</button>
            <button type="button" className="btn btn-danger" disabled={state.busy || confirm !== "DELETE" || !password} onClick={() => void remove()}>{state.busy ? "Deleting" : "Delete permanently"}</button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-2">This removes your user and the workspaces you own, including records, reports and trackers. Any card subscription is cancelled. This cannot be undone.</p>
          <TextField label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <TextField label="Type DELETE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <ErrorNotice error={state.error} />
        </div>
      </Modal>
    </section>
  );
}

/* ------------------------------------------------------------------ Support */

type Ticket = { id: string; subject: string; status: string; category: string; priority: string; createdAt?: number; updatedAt?: number; created_at?: number };

export function Support({ id }: { id?: string }) {
  if (id) return <SupportThread id={id} />;
  return <SupportList />;
}

const TICKET_TONE: Record<string, "blue" | "amber" | "green" | undefined> = { open: "blue", pending: "amber", resolved: "green" };

const CATEGORIES = [
  { value: "technical", label: "Technical problem" },
  { value: "billing", label: "Billing" },
  { value: "account", label: "Account" },
  { value: "feature", label: "Feature request" },
  { value: "other", label: "Something else" },
];

function SupportList() {
  const { data, loading, error, reload } = useApi<{ items: Ticket[] }>("/support");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject: "", message: "", category: "technical" });
  const { busy, run } = useAction();
  const create = () =>
    run(async () => {
      const { id } = await api<{ id: string }>("/support", { method: "POST", body: form });
      setOpen(false);
      setForm({ subject: "", message: "", category: "technical" });
      navigate(`/app/support/${id}`);
    }, "Ticket created");
  return (
    <div>
      <PageHead title="Support" subtitle="Ask us anything about your account or files." actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" />New ticket</button>} />
      <ErrorNotice error={error} retry={reload} />
      {loading ? <PageLoading /> : null}
      {data && !data.items.length ? <EmptyState icon={<LifeBuoy className="h-5 w-5" />} title="No support tickets" text="Tickets you open appear here with our replies." /> : null}
      {data?.items.length ? (
        <ul className="card divide-y divide-line">
          {data.items.map((t) => (
            <li key={t.id}>
              <Link to={`/app/support/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface-2">
                <span className="font-semibold">{t.subject}</span>
                <span className="flex items-center gap-2 text-xs text-ink-3">
                  {t.updatedAt ? dateTime(t.updatedAt) : null}
                  <Badge tone={TICKET_TONE[t.status]}>{t.status}</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Modal
        title="New support ticket"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" form="support-new" className="btn btn-primary" disabled={busy}>{busy ? "Sending" : "Send"}</button>
          </>
        }
      >
        <form id="support-new" className="space-y-4" onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <TextField label="Subject" required maxLength={160} value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
          <SelectField label="Category" options={CATEGORIES} value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
          <TextField multiline label="Message" required maxLength={5000} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
        </form>
      </Modal>
    </div>
  );
}

function SupportThread({ id }: { id: string }) {
  const { data, loading, error, reload } = useApi<{ ticket: Ticket; messages: { fromStaff: number; body: string; createdAt: number }[] }>(`/support/${id}`);
  const [message, setMessage] = useState("");
  const { busy, run } = useAction();
  const ticket = data?.ticket;
  const done = ticket?.status === "closed" || ticket?.status === "resolved";
  if (loading && !data) return <PageLoading />;
  if (!data || !ticket) return <div>{back("/app/support", "All tickets")}<ErrorNotice error={error} /></div>;
  return (
    <div className="space-y-4">
      <PageHead
        back={back("/app/support", "All tickets")}
        title={ticket.subject}
        subtitle={<>Opened {dateTime(ticket.created_at ?? ticket.createdAt ?? 0)}{ticket.priority === "priority" ? " · Priority support" : ""}</>}
        actions={
          <>
            <Badge tone={TICKET_TONE[ticket.status]}>{ticket.status}</Badge>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void run(async () => { await api(`/support/${id}`, { method: "PATCH", body: { status: done ? "open" : "closed" } }); await reload(); })}>
              {done ? "Reopen" : "Close ticket"}
            </button>
          </>
        }
      />
      <ol className="space-y-3">
        {data.messages.map((m, i) => (
          <li key={i} className={`card max-w-2xl p-4 ${m.fromStaff ? "border-accent" : "ml-auto"}`}>
            <p className="text-xs text-ink-3"><span className="font-semibold text-ink">{m.fromStaff ? "MarqClean AI support" : "You"}</span> · {dateTime(m.createdAt)}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{m.body}</p>
          </li>
        ))}
      </ol>
      <form className="card card-pad space-y-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`/support/${id}/messages`, { method: "POST", body: { message } }); setMessage(""); await reload(); }, "Reply sent"); }}>
        <TextField multiline label="Reply" required maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={busy || !message.trim()}><Send className="h-4 w-4" aria-hidden="true" />{busy ? "Sending" : "Send reply"}</button>
      </form>
    </div>
  );
}
