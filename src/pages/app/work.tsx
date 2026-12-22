/** Projects, tasks, time tracking and the service desk. */
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, FileText, Pencil, Send } from "lucide-react";
import { RECORD_DEFS } from "../../../shared/records";
import { api, errorMessage } from "../../lib/api";
import { date, dateTime, money, number, plural, today } from "../../lib/format";
import { Link, navigate } from "../../lib/router";
import { useSession } from "../../lib/session";
import { Badge, ErrorNotice, Modal, PageHead, PageLoading, SelectField, Stat, Tabs, TextField, useApi, useToast } from "../../ui/kit";
import { cellValue, DeleteButton, OptionBadge, RecordModal, RecordsPage, refTitle, titleOf, useDelete, useRecords, useRefs, type Rec } from "./records";

export const back = (to: string, label: string) => (
  <Link to={to} className="mb-2 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    {label}
  </Link>
);

/** Loads one record and renders it, with edit and delete controls. */
export function RecordDetail({ type, id, listPath, children }: { type: Rec["type"]; id: string; listPath: string; children: (rec: Rec, reload: () => void) => ReactNode }) {
  const { data, error, loading, reload } = useApi<{ item: Rec }>(`/records/${type}/${id}`);
  const { canWrite } = useSession();
  const remove = useDelete();
  const [editing, setEditing] = useState(false);
  const def = RECORD_DEFS[type];
  const { refs } = useRefs(def.fields.flatMap((f) => (f.ref ? [f.ref] : [])));

  if (loading && !data) return <PageLoading />;
  if (!data) return <div>{back(listPath, `All ${def.plural.toLowerCase()}`)}<ErrorNotice error={error} /></div>;
  const rec = data.item;
  return (
    <div className="space-y-6">
      <PageHead
        back={back(listPath, `All ${def.plural.toLowerCase()}`)}
        title={titleOf(rec)}
        subtitle={rec.sample ? "Sample record" : `Updated ${dateTime(rec.updatedAt)}`}
        actions={canWrite ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden="true" />Edit</button>
            <DeleteButton rec={rec} label="Delete" onDelete={async () => { if (await remove(rec)) navigate(listPath); }} />
          </>
        ) : null}
      />
      <dl className="card card-pad grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {def.fields.filter((f) => f.key !== def.title && f.type !== "lines" && f.type !== "formFields" && rec.data[f.key] !== null && rec.data[f.key] !== "" && rec.data[f.key] !== undefined).map((f) => (
          <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2 lg:col-span-4" : ""}>
            <dt className="text-xs font-semibold text-ink-3">{f.label}</dt>
            <dd className="mt-0.5 text-sm">{f.type === "textarea" ? <p className="whitespace-pre-wrap">{String(rec.data[f.key])}</p> : cellValue(rec, f, refs, String(rec.data.currency ?? "ZAR"))}</dd>
          </div>
        ))}
      </dl>
      {children(rec, () => void reload())}
      <RecordModal type={type} open={editing} record={rec} onClose={() => setEditing(false)} onSaved={() => void reload()} />
    </div>
  );
}

/* ------------------------------------------------------------------ Projects */

export function Projects({ id }: { id?: string }) {
  if (id) return <ProjectDetail id={id} />;
  return (
    <RecordsPage
      type="project"
      subtitle="Plan client and internal work, with tasks, budgets and health."
      onOpen={(rec) => navigate(`/app/projects/${rec.id}`)}
      board
      emptyText="Create a project to group tasks and time."
    />
  );
}

function ProjectDetail({ id }: { id: string }) {
  const [tab, setTab] = useState<"tasks" | "time">("tasks");
  return (
    <RecordDetail type="project" id={id} listPath="/app/projects">
      {(project) => <ProjectChildren project={project} tab={tab} setTab={setTab} />}
    </RecordDetail>
  );
}

function ProjectChildren({ project, tab, setTab }: { project: Rec; tab: "tasks" | "time"; setTab: (t: "tasks" | "time") => void }) {
  const tasks = useRecords("task", `?parent=${project.id}`);
  const time = useRecords("time_entry", `?parent=${project.id}`);
  const done = tasks.items.filter((t) => t.data.status === "done").length;
  const hours = time.items.reduce((sum, t) => sum + (Number(t.data.hours) || 0), 0);
  const budget = Number(project.data.budget_hours) || 0;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Tasks done" value={`${done} of ${tasks.items.length}`} />
        <Stat label="Hours logged" value={number(hours, 2)} hint={budget ? `${number(budget, 1)} budgeted` : undefined} tone={budget && hours > budget ? "red" : undefined} />
        <Stat label="Budget used" value={budget ? `${Math.round((hours / budget) * 100)}%` : "—"} />
      </div>
      <Tabs label="Project sections" value={tab} onChange={setTab} tabs={[{ key: "tasks", label: "Tasks", count: tasks.items.length }, { key: "time", label: "Time", count: time.items.length }]} />
      {tab === "tasks" ? (
        <RecordsPage type="task" headless board parentQuery={project.id} presets={{ project_id: project.id }} emptyText="Add the first task for this project." />
      ) : (
        <RecordsPage type="time_entry" headless parentQuery={project.id} presets={{ project_id: project.id, date: today() }} emptyText="Log time spent on this project." />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Tasks */

export function Tasks() {
  return <RecordsPage type="task" subtitle="Everything that needs doing, across projects." board boardFirst emptyText="Tasks belong to a project. Create a project first, then add tasks." />;
}

/* ------------------------------------------------------------------ Time */

export function TimeSheet() {
  const time = useRecords("time_entry");
  const { refs } = useRefs(["project", "company"]);
  const { canWrite } = useSession();
  const [invoicing, setInvoicing] = useState(false);
  const [version, setVersion] = useState(0);
  const month = today().slice(0, 7);
  const thisMonth = time.items.filter((t) => String(t.data.date ?? "").startsWith(month));
  const sum = (list: Rec[]) => list.reduce((s, t) => s + (Number(t.data.hours) || 0), 0);
  const unbilled = time.items.filter((t) => t.data.billable === "yes" && t.data.approval !== "invoiced");
  const unbilledValue = unbilled.reduce((s, t) => s + (Number(t.data.hours) || 0) * (Number(t.data.rate) || 0), 0);

  return (
    <div>
      <PageHead title="Time" subtitle="Log hours against projects and turn billable time into invoices." />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat label="This month" value={`${number(sum(thisMonth), 2)} h`} />
        <Stat label="Billable this month" value={`${number(sum(thisMonth.filter((t) => t.data.billable === "yes")), 2)} h`} tone="green" />
        <Stat label="Unbilled billable time" value={money(unbilledValue)} hint={`${number(sum(unbilled), 2)} h at the entry rates`} tone="amber" />
      </div>
      <RecordsPage
        key={version}
        type="time_entry"
        headless
        emptyText="Log your first time entry. Entries need a project."
        actions={canWrite && unbilled.length ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInvoicing(true)}><FileText className="h-4 w-4" aria-hidden="true" />Invoice unbilled time</button>
        ) : null}
      />
      <InvoiceTime
        open={invoicing}
        entries={unbilled}
        projects={refs.project ?? []}
        companies={refs.company ?? []}
        onClose={() => setInvoicing(false)}
        onDone={() => { void time.reload(); setVersion((v) => v + 1); }}
      />
    </div>
  );
}

function InvoiceTime({ open, entries, projects, companies, onClose, onDone }: {
  open: boolean;
  entries: Rec[];
  projects: { id: string; title: string; data: Record<string, unknown> }[];
  companies: { id: string; title: string; data: Record<string, unknown> }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [companyId, setCompanyId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [rate, setRate] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const projectCompany = (projectId: unknown) => String(projects.find((p) => p.id === projectId)?.data.company_id ?? "");
  const clients = companies.filter((c) => entries.some((e) => projectCompany(e.data.project_id) === c.id));
  const selected = entries.filter((e) => companyId && projectCompany(e.data.project_id) === companyId);
  const fallbackRate = Number(rate) || 0;
  const lines = selected.map((e) => ({
    description: `${date(String(e.data.date))} · ${refTitle({ project: projects }, "project", e.data.project_id)}: ${String(e.data.description)}`.slice(0, 300),
    quantity: Number(e.data.hours) || 0,
    unitPrice: Number(e.data.rate) || fallbackRate,
  }));
  const missingRate = lines.some((l) => !l.unitPrice);
  const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);

  const create = async () => {
    setBusy(true);
    try {
      const company = companies.find((c) => c.id === companyId);
      const due = new Date(Date.now() + 14 * 86400_000).toLocaleDateString("en-CA");
      const { item } = await api<{ item: Rec }>("/records/invoice", {
        method: "POST",
        body: { number: invoiceNumber, company_id: companyId, issue_date: today(), due_date: due, currency: company?.data.currency ?? "ZAR", tax_rate: 15, items: lines.slice(0, 100) },
      });
      await Promise.all(selected.slice(0, 100).map((e) => api(`/records/time_entry/${e.id}`, { method: "PATCH", body: { approval: "invoiced" } })));
      toast("Draft invoice created");
      onDone();
      onClose();
      navigate(`/app/invoices/${item.id}`);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Invoice unbilled time"
      open={open}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy || !lines.length || !invoiceNumber || missingRate} onClick={() => void create()}>{busy ? "Creating" : "Create draft invoice"}</button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-3">Billable entries for the client's projects are added as line items with 15% VAT. You can edit the draft before sending it.</p>
        <SelectField label="Client" placeholder="Choose a client" options={clients.map((c) => ({ value: c.id, label: c.title }))} value={companyId} onChange={(e) => setCompanyId(e.target.value)} help={!clients.length ? "Link projects to a client to invoice their time." : undefined} />
        <TextField label="Invoice number" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="INV-001" maxLength={40} />
        {selected.some((e) => !Number(e.data.rate)) ? <TextField label="Hourly rate for entries without one" type="number" min={0} value={rate} onChange={(e) => setRate(e.target.value)} /> : null}
        {companyId ? <p className="text-sm font-semibold">{plural(lines.length, "entry", "entries")}, {money(total, String(companies.find((c) => c.id === companyId)?.data.currency ?? "ZAR"))} before VAT{lines.length > 100 ? " (first 100 will be billed)" : ""}</p> : null}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Service desk */

export function Tickets({ id }: { id?: string }) {
  if (id) return <TicketDetail id={id} />;
  return <TicketList />;
}

function TicketList() {
  const tickets = useRecords("ticket");
  const open = tickets.items.filter((t) => t.data.status === "open" || t.data.status === "pending");
  const overdue = open.filter((t) => String(t.data.due_date ?? "9999") < today());
  return (
    <div>
      <PageHead title="Service desk" subtitle="Client and internal requests, with priorities and response due dates." />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Open and waiting" value={open.length} tone="blue" />
        <Stat label="Past response due" value={overdue.length} tone={overdue.length ? "red" : "green"} />
        <Stat label="Urgent or high" value={open.filter((t) => t.data.priority === "urgent" || t.data.priority === "high").length} tone="amber" />
      </div>
      <RecordsPage type="ticket" headless board onOpen={(rec) => navigate(`/app/tickets/${rec.id}`)} emptyText="Log a request, or share a client portal or public form so requests arrive here." />
    </div>
  );
}

function TicketDetail({ id }: { id: string }) {
  return (
    <RecordDetail type="ticket" id={id} listPath="/app/tickets">
      {(ticket, reload) => <TicketThread ticket={ticket} onChange={reload} />}
    </RecordDetail>
  );
}

function TicketThread({ ticket, onChange }: { ticket: Rec; onChange: () => void }) {
  const replies = useRecords("ticket_reply", `?parent=${ticket.id}`);
  const { canWrite } = useSession();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [busy, setBusy] = useState(false);
  const ordered = useMemo(() => [...replies.items].sort((a, b) => a.createdAt - b.createdAt), [replies.items]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/records/ticket_reply", { method: "POST", body: { ticket_id: ticket.id, body, visibility } });
      if (visibility === "public" && ticket.data.status === "open") await api(`/records/ticket/${ticket.id}`, { method: "PATCH", body: { status: "pending" } });
      setBody("");
      await replies.reload();
      onChange();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3" aria-labelledby="conversation-heading">
      <h2 id="conversation-heading" className="flex items-center gap-2 text-lg font-semibold">Conversation <OptionBadge type="ticket" field="status" value={ticket.data.status} /></h2>
      <ol className="space-y-3">
        {ordered.map((r) => (
          <li key={r.id} className={`card p-4 ${r.data.visibility === "internal" ? "border-dashed bg-surface-2" : ""}`}>
            <p className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
              <span className="font-semibold text-ink">{String(r.data.author ?? "Team")}</span>
              {dateTime(r.createdAt)}
              {r.data.visibility === "internal" ? <Badge tone="amber">Internal note</Badge> : <Badge>Visible to client</Badge>}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm">{String(r.data.body)}</p>
          </li>
        ))}
        {!ordered.length && !replies.loading ? <li className="text-sm text-ink-3">No replies yet.</li> : null}
      </ol>
      {canWrite ? (
        <form className="card card-pad space-y-3" onSubmit={send}>
          <TextField multiline label="Reply" required maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SelectField label="Visibility" options={[{ value: "public", label: "Visible to client" }, { value: "internal", label: "Internal note" }]} value={visibility} onChange={(e) => setVisibility(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={busy || !body.trim()}><Send className="h-4 w-4" aria-hidden="true" />{busy ? "Sending" : "Add reply"}</button>
          </div>
          <p className="field-help">Replies are shown in the client portal. They are not emailed automatically.</p>
        </form>
      ) : null}
    </section>
  );
}
