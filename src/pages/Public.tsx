/** Pages that clients of a workspace see: the portal and intake forms. No account needed. */
import { useState } from "react";
import { CircleCheck, FileText } from "lucide-react";
import type { FormQuestion } from "../../shared/records";
import { api, errorMessage } from "../lib/api";
import { date, dateTime, money } from "../lib/format";
import Logo from "../ui/Logo";
import ThemeButton from "../ui/ThemeButton";
import { Badge, ErrorNotice, Modal, Notice, PageLoading, SelectField, TextField, useAction, useApi } from "../ui/kit";

function PublicFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-3 px-4">
          <p className="truncate font-semibold">{title}</p>
          <ThemeButton />
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-line py-4 text-center text-xs text-ink-3">
        <a href="/" className="inline-flex items-center gap-2 hover:text-ink">Powered by <Logo markOnly /> MarqClean AI</a>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ Client portal */

type Portal = {
  workspace: string;
  client: string;
  projects: { id: string; name: string; status: string; due: string | null; tasks: number; done: number }[];
  tickets: { id: string; subject: string; status: string; createdAt: number; description: string; replies: { body: string; author: string; at: number }[] }[];
  invoices: { id: string; data: { number?: string; status?: string; currency?: string; issue_date?: string; due_date?: string; total?: number } }[];
};

const label = (value: string) => value.replace(/_/g, " ");

export function PortalPage({ token }: { token: string }) {
  const { data, error, loading, reload } = useApi<Portal>(`/public/portal/${token}`);
  const [creating, setCreating] = useState(false);
  if (loading && !data) return <PublicFrame title="Client portal"><PageLoading /></PublicFrame>;
  if (!data) return <PublicFrame title="Client portal"><ErrorNotice error={error} /></PublicFrame>;
  return (
    <PublicFrame title={`${data.workspace} · Client portal`}>
      <h1 className="text-2xl font-bold">{data.client}</h1>
      <p className="mt-1 text-sm text-ink-3">Projects, requests and invoices shared with you by {data.workspace}. Keep this link private.</p>

      <section className="mt-6" aria-labelledby="portal-projects">
        <h2 id="portal-projects" className="mb-2 text-lg font-semibold">Projects</h2>
        {data.projects.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.projects.map((p) => (
              <li key={p.id} className="card p-4">
                <div className="flex items-start justify-between gap-2"><p className="font-semibold">{p.name}</p><Badge tone={p.status === "completed" ? "green" : "blue"}>{label(p.status)}</Badge></div>
                <p className="mt-1 text-xs text-ink-3">{p.due ? `Due ${date(p.due)} · ` : ""}{p.done} of {p.tasks} tasks done</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-surface-2" aria-hidden="true"><div className="h-full rounded-pill bg-accent" style={{ width: `${p.tasks ? (p.done / p.tasks) * 100 : 0}%` }} /></div>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-3">No projects to show yet.</p>}
      </section>

      <section className="mt-8" aria-labelledby="portal-requests">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 id="portal-requests" className="text-lg font-semibold">Requests</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>New request</button>
        </div>
        {data.tickets.length ? (
          <ul className="space-y-3">
            {data.tickets.map((t) => <PortalTicket key={t.id} token={token} ticket={t} onReplied={reload} />)}
          </ul>
        ) : <p className="text-sm text-ink-3">No requests yet.</p>}
      </section>

      <section className="mt-8" aria-labelledby="portal-invoices">
        <h2 id="portal-invoices" className="mb-2 text-lg font-semibold">Invoices</h2>
        {data.invoices.length ? (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Number</th><th>Date</th><th>Due</th><th className="num">Total</th><th>Status</th></tr></thead>
              <tbody>
                {data.invoices.map(({ id, data: invoice }) => (
                  <tr key={id}>
                    <td className="font-semibold">{invoice.number}</td>
                    <td>{date(invoice.issue_date)}</td>
                    <td>{date(invoice.due_date)}</td>
                    <td className="num">{money(Number(invoice.total ?? 0), invoice.currency ?? "ZAR")}</td>
                    <td><Badge tone={invoice.status === "paid" ? "green" : invoice.status === "overdue" ? "red" : "amber"}>{label(invoice.status ?? "sent")}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-ink-3">No invoices to show.</p>}
      </section>

      <NewRequest token={token} open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); void reload(); }} />
    </PublicFrame>
  );
}

function PortalTicket({ token, ticket, onReplied }: { token: string; ticket: Portal["tickets"][number]; onReplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ author: "", body: "" });
  const { busy, run } = useAction();
  return (
    <li className="card p-4">
      <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="font-semibold">{ticket.subject}</span>
        <span className="flex items-center gap-2 text-xs text-ink-3">{date(ticket.createdAt)}<Badge tone={ticket.status === "resolved" || ticket.status === "closed" ? "green" : "blue"}>{label(ticket.status)}</Badge></span>
      </button>
      {open ? (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          <p className="whitespace-pre-wrap text-sm text-ink-2">{ticket.description}</p>
          {ticket.replies.map((r, i) => (
            <div key={i} className="rounded-lg bg-surface-2 p-3">
              <p className="text-xs text-ink-3"><span className="font-semibold text-ink">{r.author}</span> · {dateTime(r.at)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{r.body}</p>
            </div>
          ))}
          <form className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`/public/portal/${token}/tickets/${ticket.id}/replies`, { method: "POST", body: form }); setForm((f) => ({ ...f, body: "" })); onReplied(); }, "Reply sent"); }}>
            <TextField label="Your name" required maxLength={120} value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} />
            <TextField label="Reply" required maxLength={8000} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
            <button type="submit" className="btn btn-primary" disabled={busy}>Send</button>
          </form>
        </div>
      ) : null}
    </li>
  );
}

function NewRequest({ token, open, onClose, onCreated }: { token: string; open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ requester: "", email: "", subject: "", description: "" });
  const { busy, run } = useAction();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <Modal
      title="New request"
      open={open}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="portal-request" className="btn btn-primary" disabled={busy}>{busy ? "Sending" : "Send request"}</button>
        </>
      }
    >
      <form
        id="portal-request"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api(`/public/portal/${token}/tickets`, { method: "POST", body: form });
            setForm((f) => ({ ...f, subject: "", description: "" }));
            onCreated();
          }, "Request sent");
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Your name" required maxLength={120} value={form.requester} onChange={set("requester")} />
          <TextField label="Your email" type="email" required value={form.email} onChange={set("email")} />
        </div>
        <TextField label="Subject" required maxLength={200} value={form.subject} onChange={set("subject")} />
        <TextField multiline label="How can we help?" required maxLength={8000} value={form.description} onChange={set("description")} />
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Intake forms */

type Question = FormQuestion;
type FormData = { name: string; intro: string; fields: Question[]; open: boolean; workspace: string };

export function PublicForm({ id }: { id: string }) {
  const { data, error, loading } = useApi<FormData>(`/public/forms/${id}`);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<{ busy?: boolean; done?: boolean; error?: string }>({});

  if (loading && !data) return <PublicFrame title="Form"><PageLoading /></PublicFrame>;
  if (!data) return <PublicFrame title="Form"><ErrorNotice error={error} /></PublicFrame>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      await api(`/public/forms/${id}`, { method: "POST", body: { answers, website } });
      setState({ done: true });
    } catch (err) {
      setState({ error: errorMessage(err) });
    }
  };

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setAnswers((a) => ({ ...a, [key]: e.target.value }));

  return (
    <PublicFrame title={data.workspace}>
      <div className="mx-auto max-w-xl">
        {state.done ? (
          <div className="card card-pad text-center">
            <CircleCheck className="mx-auto h-10 w-10 text-success" aria-hidden="true" />
            <h1 className="mt-3 text-xl font-bold">Thank you</h1>
            <p className="mt-1 text-sm text-ink-3">{data.workspace} has received your response.</p>
            <button type="button" className="btn btn-secondary mt-4" onClick={() => { setAnswers({}); setState({}); }}>Send another</button>
          </div>
        ) : (
          <>
            <h1 className="flex items-center gap-2 text-2xl font-bold"><FileText className="h-6 w-6 text-accent" aria-hidden="true" />{data.name}</h1>
            {data.intro ? <p className="mt-2 whitespace-pre-wrap text-ink-2">{data.intro}</p> : null}
            {!data.open ? <div className="mt-6"><Notice tone="warning">This form is no longer accepting responses.</Notice></div> : null}
            {data.open && data.fields.length ? (
              <form className="card card-pad mt-6 space-y-4" onSubmit={submit}>
                {data.fields.map((q) => {
                  const value = answers[q.id] ?? "";
                  if (q.type === "textarea") return <TextField key={q.id} multiline label={q.label} required={q.required} maxLength={4000} value={value} onChange={set(q.id)} />;
                  const choices = q.type === "select" ? (q.options ?? "").split(",").map((o) => o.trim()).filter(Boolean) : [];
                  if (choices.length) return <SelectField key={q.id} label={q.label} required={q.required} options={choices} placeholder="Choose one" value={value} onChange={set(q.id)} />;
                  const type = q.type === "email" || q.type === "tel" ? q.type : "text";
                  return <TextField key={q.id} type={type} label={q.label} required={q.required} maxLength={4000} value={value} onChange={set(q.id)} />;
                })}
                <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                <ErrorNotice error={state.error} />
                <button type="submit" className="btn btn-primary w-full" disabled={state.busy}>{state.busy ? "Sending" : "Submit"}</button>
                <p className="text-xs text-ink-3">Your answers go to {data.workspace}. <a className="underline" href="/privacy">Privacy Policy</a></p>
              </form>
            ) : null}
          </>
        )}
      </div>
    </PublicFrame>
  );
}
