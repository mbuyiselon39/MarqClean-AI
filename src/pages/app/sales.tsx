/** Clients, the sales pipeline, invoices and intake forms. */
import { useState } from "react";
import { Copy, ExternalLink, Link2, Printer } from "lucide-react";
import { lineTotals, type FormQuestion, type LineItem } from "../../../shared/records";
import { api, errorMessage } from "../../lib/api";
import { date, dateTime, money, plural, today } from "../../lib/format";
import { Link, navigate } from "../../lib/router";
import { useSession } from "../../lib/session";
import { Badge, ConfirmButton, ErrorNotice, Notice, PageHead, PageLoading, Stat, Tabs, useApi, useToast } from "../../ui/kit";
import { OptionBadge, RecordsPage, useRecords, useRefs, type Rec } from "./records";
import { RecordDetail } from "./work";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ Clients */

export function Clients({ id }: { id?: string }) {
  const [tab, setTab] = useState<"clients" | "contacts">("clients");
  if (id) return <ClientDetail id={id} />;
  return (
    <div>
      <PageHead title="Clients" subtitle="Companies and the people you deal with." />
      <Tabs label="Client views" value={tab} onChange={setTab} tabs={[{ key: "clients", label: "Companies" }, { key: "contacts", label: "Contacts" }]} />
      <div className="mt-4">
        {tab === "clients" ? (
          <RecordsPage type="company" headless onOpen={(rec) => navigate(`/app/clients/${rec.id}`)} emptyText="Add your first client." />
        ) : (
          <RecordsPage type="contact" headless emptyText="Add contacts and link them to clients." />
        )}
      </div>
    </div>
  );
}

function ClientDetail({ id }: { id: string }) {
  return (
    <RecordDetail type="company" id={id} listPath="/app/clients">
      {(company) => <ClientRelated company={company} />}
    </RecordDetail>
  );
}

function ClientRelated({ company }: { company: Rec }) {
  const [tab, setTab] = useState<"contacts" | "projects" | "invoices" | "tickets" | "deals">("contacts");
  return (
    <div className="space-y-4">
      <PortalLinks company={company} />
      <Tabs
        label="Client records"
        value={tab}
        onChange={setTab}
        tabs={[{ key: "contacts", label: "Contacts" }, { key: "projects", label: "Projects" }, { key: "invoices", label: "Invoices" }, { key: "tickets", label: "Tickets" }, { key: "deals", label: "Deals" }]}
      />
      {tab === "contacts" ? <RecordsPage type="contact" headless parentQuery={company.id} presets={{ company_id: company.id }} /> : null}
      {tab === "projects" ? <ClientProjects companyId={company.id} /> : null}
      {tab === "invoices" ? <RecordsPage type="invoice" headless parentQuery={company.id} presets={{ company_id: company.id, currency: company.data.currency }} onOpen={(r) => navigate(`/app/invoices/${r.id}`)} /> : null}
      {tab === "tickets" ? <RecordsPage type="ticket" headless parentQuery={company.id} presets={{ company_id: company.id }} onOpen={(r) => navigate(`/app/tickets/${r.id}`)} /> : null}
      {tab === "deals" ? <RecordsPage type="deal" headless parentQuery={company.id} presets={{ company_id: company.id }} /> : null}
    </div>
  );
}

function ClientProjects({ companyId }: { companyId: string }) {
  const { items, loading } = useRecords("project");
  const linked = items.filter((p) => p.data.company_id === companyId);
  if (loading) return <PageLoading />;
  if (!linked.length) return <p className="text-sm text-ink-3">No projects for this client yet. Create one under <Link className="text-link underline" to="/app/projects">Projects</Link>.</p>;
  return (
    <ul className="card divide-y divide-line">
      {linked.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link className="font-semibold hover:text-link" to={`/app/projects/${p.id}`}>{String(p.data.name)}</Link>
          <OptionBadge type="project" field="status" value={p.data.status} />
        </li>
      ))}
    </ul>
  );
}

function PortalLinks({ company }: { company: Rec }) {
  const { plan, canWrite } = useSession();
  const enabled = plan.features.includes("clientPortal");
  const { data, reload } = useApi<{ links: { id: string; companyId: string; createdAt: number; expiresAt: number | null }[] }>(enabled ? "/portal-links" : null);
  const [url, setUrl] = useState("");
  const toast = useToast();
  const links = data?.links.filter((l) => l.companyId === company.id) ?? [];

  const create = async () => {
    try {
      const result = await api<{ url: string }>("/portal-links", { method: "POST", body: { companyId: company.id } });
      setUrl(result.url);
      if (await copyText(result.url)) toast("Portal link copied");
      await reload();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <section className="card card-pad" aria-labelledby="portal-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="portal-heading" className="flex items-center gap-2 font-semibold"><Link2 className="h-4 w-4 text-accent" aria-hidden="true" />Client portal</h2>
          <p className="mt-1 text-sm text-ink-3">A private link where this client sees their projects, invoices and requests, and can send new ones.</p>
        </div>
        {enabled ? (canWrite ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => void create()}>Create link</button> : null) : <Link to="/app/subscription" className="btn btn-secondary btn-sm">Available on Business</Link>}
      </div>
      {url ? (
        <div className="mt-3">
          <Notice tone="success" title="Copy this link now. It is shown only once.">
            <span className="break-all">{url}</span>
            <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={async () => toast((await copyText(url)) ? "Copied" : "Select the link and copy it", "info")}><Copy className="h-4 w-4" aria-hidden="true" />Copy</button>
          </Notice>
        </div>
      ) : null}
      {links.length ? (
        <ul className="mt-3 divide-y divide-line text-sm">
          {links.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>Created {date(l.createdAt)}{l.expiresAt ? `, expires ${date(l.expiresAt)}` : ""}</span>
              {canWrite ? (
                <ConfirmButton message="The client will no longer be able to open this link." confirmLabel="Revoke" onConfirm={async () => { await api(`/portal-links/${l.id}`, { method: "DELETE" }); await reload(); }}>
                  Revoke
                </ConfirmButton>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ Pipeline */

export function Deals() {
  const deals = useRecords("deal");
  const open = deals.items.filter((d) => d.data.stage !== "won" && d.data.stage !== "lost");
  const sum = (list: Rec[]) => list.reduce((s, d) => s + (Number(d.data.value) || 0), 0);
  const [tab, setTab] = useState<"deals" | "activity">("deals");
  const { me } = useSession();
  const currency = me?.org?.currency ?? "ZAR";
  return (
    <div>
      <PageHead title="Deals" subtitle="Your sales pipeline and follow-ups." />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Open pipeline" value={money(sum(open), currency, 0)} hint={plural(open.length, "deal")} tone="blue" />
        <Stat label="Won" value={money(sum(deals.items.filter((d) => d.data.stage === "won")), currency, 0)} tone="green" />
        <Stat label="Closing within 30 days" value={open.filter((d) => d.data.close_date && String(d.data.close_date) <= new Date(Date.now() + 30 * 86400_000).toLocaleDateString("en-CA")).length} />
      </div>
      <Tabs label="Pipeline views" value={tab} onChange={setTab} tabs={[{ key: "deals", label: "Pipeline" }, { key: "activity", label: "Activity and follow-ups" }]} />
      <div className="mt-4">
        {tab === "deals" ? <RecordsPage type="deal" headless board boardFirst emptyText="Add a deal to start your pipeline." /> : <RecordsPage type="activity" headless presets={{ date: today() }} emptyText="Record calls, meetings and follow-ups." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Invoices */

export function Invoices({ id }: { id?: string }) {
  if (id) return <InvoiceDetail id={id} />;
  return <InvoiceList />;
}

function InvoiceList() {
  const invoices = useRecords("invoice");
  const zar = invoices.items.filter((i) => (i.data.currency ?? "ZAR") === "ZAR");
  const total = (list: Rec[]) => list.reduce((s, i) => s + (Number(i.data.total) || 0), 0);
  const outstanding = zar.filter((i) => i.data.status === "sent" || i.data.status === "overdue");
  const overdue = outstanding.filter((i) => i.data.status === "overdue" || String(i.data.due_date ?? "9999") < today());
  const next = `INV-${String(invoices.items.filter((i) => !i.sample).length + 1).padStart(4, "0")}`;
  return (
    <div>
      <PageHead title="Invoices" subtitle="Bill clients, record payments and follow up what is outstanding." />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Outstanding (ZAR)" value={money(total(outstanding))} hint={plural(outstanding.length, "invoice")} tone="amber" />
        <Stat label="Overdue (ZAR)" value={money(total(overdue))} hint={plural(overdue.length, "invoice")} tone={overdue.length ? "red" : "green"} />
        <Stat label="Paid (ZAR)" value={money(total(zar.filter((i) => i.data.status === "paid")))} tone="green" />
      </div>
      <RecordsPage type="invoice" headless onOpen={(rec) => navigate(`/app/invoices/${rec.id}`)} presets={{ number: next }} emptyText="Create a client first, then raise an invoice." />
    </div>
  );
}

function InvoiceDetail({ id }: { id: string }) {
  return (
    <RecordDetail type="invoice" id={id} listPath="/app/invoices">
      {(invoice, reload) => <InvoiceDocument invoice={invoice} onChange={reload} />}
    </RecordDetail>
  );
}

function InvoiceDocument({ invoice, onChange }: { invoice: Rec; onChange: () => void }) {
  const { me, canWrite } = useSession();
  const { refs } = useRefs(["company"]);
  const toast = useToast();
  const company = refs.company?.find((c) => c.id === invoice.data.company_id);
  const items = (invoice.data.items as LineItem[] | undefined) ?? [];
  const currency = String(invoice.data.currency ?? "ZAR");
  const totals = lineTotals(items, Number(invoice.data.tax_rate ?? 0));
  const status = String(invoice.data.status ?? "draft");

  const setStatus = async (value: string) => {
    try {
      await api(`/records/invoice/${invoice.id}`, { method: "PATCH", body: { status: value } });
      toast("Invoice updated");
      onChange();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <section className="space-y-3" aria-label="Invoice document">
      <div className="no-print flex flex-wrap gap-2">
        {canWrite && status === "draft" ? <button type="button" className="btn btn-primary btn-sm" onClick={() => void setStatus("sent")}>Mark as sent</button> : null}
        {canWrite && (status === "sent" || status === "overdue") ? <button type="button" className="btn btn-primary btn-sm" onClick={() => void setStatus("paid")}>Mark as paid</button> : null}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" />Print or save as PDF</button>
      </div>
      <article className="card print-area p-6 sm:p-10">
        <header className="flex flex-wrap justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className="text-xl font-bold">{me?.org?.name}</p>
            <p className="text-sm text-ink-3">{invoice.data.tax_rate ? "Tax invoice" : "Invoice"}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 text-sm">
            <dt className="text-ink-3">Number</dt><dd className="text-right font-semibold">{String(invoice.data.number)}</dd>
            <dt className="text-ink-3">Issued</dt><dd className="text-right">{date(String(invoice.data.issue_date ?? ""))}</dd>
            <dt className="text-ink-3">Due</dt><dd className="text-right">{date(String(invoice.data.due_date ?? ""))}</dd>
            <dt className="text-ink-3">Status</dt><dd className="text-right"><OptionBadge type="invoice" field="status" value={status} /></dd>
          </dl>
        </header>
        <div className="py-4 text-sm">
          <p className="text-ink-3">Bill to</p>
          <p className="font-semibold">{company?.title ?? "Client"}</p>
          {company?.data.address ? <p className="whitespace-pre-wrap">{String(company.data.address)}</p> : null}
          {company?.data.vat_number ? <p>VAT number {String(company.data.vat_number)}</p> : null}
          {company?.data.email ? <p>{String(company.data.email)}</p> : null}
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {items.map((line, i) => (
                <tr key={i}>
                  <td>{line.description}</td>
                  <td className="num">{line.quantity}</td>
                  <td className="num">{money(line.unitPrice, currency)}</td>
                  <td className="num">{money(line.quantity * line.unitPrice, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto mt-4 grid w-full max-w-xs grid-cols-2 gap-y-1 text-right text-sm tabular-nums">
          <dt className="text-ink-3">Subtotal</dt><dd>{money(totals.subtotal, currency)}</dd>
          <dt className="text-ink-3">VAT / tax ({Number(invoice.data.tax_rate ?? 0)}%)</dt><dd>{money(totals.tax, currency)}</dd>
          <dt className="text-base font-bold">Total</dt><dd className="text-base font-bold">{money(totals.total, currency)}</dd>
        </dl>
        {invoice.data.notes ? <p className="mt-6 whitespace-pre-wrap border-t border-line pt-4 text-sm text-ink-2">{String(invoice.data.notes)}</p> : null}
      </article>
    </section>
  );
}

/* ------------------------------------------------------------------ Forms */

export function Forms({ id }: { id?: string }) {
  const { plan } = useSession();
  if (id) return <FormDetail id={id} />;
  return (
    <RecordsPage
      type="form"
      subtitle="Collect requests and leads with a public form that feeds your service desk or pipeline."
      onOpen={(rec) => navigate(`/app/forms/${rec.id}`)}
      intro={plan.features.includes("advancedWorkflows") ? null : (
        <div className="mb-4">
          <Notice tone="info" action={<Link to="/app/subscription" className="btn btn-primary btn-sm">View plans</Link>}>
            Public forms are part of the Professional and Enterprise plans.
          </Notice>
        </div>
      )}
      emptyText="Build a form, share its link and collect responses here."
    />
  );
}

function FormDetail({ id }: { id: string }) {
  return (
    <RecordDetail type="form" id={id} listPath="/app/forms">
      {(form) => <FormResponses form={form} />}
    </RecordDetail>
  );
}

function FormResponses({ form }: { form: Rec }) {
  const submissions = useRecords("submission", `?parent=${form.id}`);
  const toast = useToast();
  const url = `${window.location.origin}/forms/${form.id}`;
  const questions = (form.data.fields as FormQuestion[] | undefined) ?? [];
  return (
    <div className="space-y-4">
      <section className="card card-pad" aria-labelledby="share-heading">
        <h2 id="share-heading" className="font-semibold">Share the form</h2>
        <p className="mt-1 break-all text-sm text-ink-2">{url}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={async () => toast((await copyText(url)) ? "Link copied" : "Select the link and copy it", "info")}><Copy className="h-4 w-4" aria-hidden="true" />Copy link</button>
          <a className="btn btn-secondary btn-sm" href={url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />Open form</a>
          <Badge tone={form.data.state === "closed" ? undefined : "green"}>{form.data.state === "closed" ? "Closed" : `${questions.length} questions, accepting responses`}</Badge>
        </div>
      </section>
      <section aria-labelledby="responses-heading">
        <h2 id="responses-heading" className="mb-2 text-lg font-semibold">Responses</h2>
        <ErrorNotice error={submissions.error} />
        <ul className="space-y-3">
          {submissions.items.map((s) => (
            <li key={s.id} className="card p-4">
              <p className="text-xs text-ink-3">{dateTime(s.createdAt)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{String(s.data.answers ?? s.data.summary)}</p>
            </li>
          ))}
        </ul>
        {!submissions.items.length && !submissions.loading ? <p className="text-sm text-ink-3">No responses yet.</p> : null}
      </section>
    </div>
  );
}
