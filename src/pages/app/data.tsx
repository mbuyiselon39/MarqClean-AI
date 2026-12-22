/** Saved reports, custom trackers and processed file history. */
import { useEffect, useState } from "react";
import { Download, FileBarChart, FileSpreadsheet, Plus, Printer, Table2, Trash2, Upload } from "lucide-react";
import { buildXlsx, S, type Cell } from "../../../shared/xlsx";
import { api, errorMessage } from "../../lib/api";
import { date, dateTime, fileSize, money, number, plural } from "../../lib/format";
import { ACCEPT_TABLES, baseName, download, readTable, toCsv, XLSX_MIME } from "../../lib/files";
import { Link, navigate } from "../../lib/router";
import { useSession } from "../../lib/session";
import { Badge, ConfirmButton, EmptyState, ErrorNotice, Modal, PageHead, PageLoading, SelectField, Stat, TextField, useAction, useApi, useToast } from "../../ui/kit";
import { back } from "./work";

/* ------------------------------------------------------------------ Reports */

type ReportRow = { id: string; title: string; kind: string; createdAt: number };
type Report = ReportRow & { content: Record<string, unknown> };
type Exception = { type: string; reference: string; source: number | null; target: number | null; note: string };

const KIND: Record<string, string> = { cleaning: "Data cleaning", reconciliation: "Reconciliation" };

export function Reports({ id }: { id?: string }) {
  if (id) return <ReportView id={id} />;
  return <ReportList />;
}

function ReportList() {
  const { data, loading, error, reload } = useApi<{ items: ReportRow[] }>("/reports");
  const { canWrite, refresh } = useSession();
  const { run } = useAction();
  return (
    <div>
      <PageHead title="Reports" subtitle="Saved results from cleaning and reconciliation runs." />
      <ErrorNotice error={error} retry={reload} />
      {loading && !data ? <PageLoading /> : null}
      {data && !data.items.length ? (
        <EmptyState icon={<FileBarChart className="h-5 w-5" />} title="No saved reports" text="Run a cleaning or reconciliation, then choose Save run and report.">
          <Link className="btn btn-primary" to="/app/cleaning">Clean a file</Link>
          <Link className="btn btn-secondary" to="/app/reconciliation">Reconcile files</Link>
        </EmptyState>
      ) : null}
      {data?.items.length ? (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Report</th><th>Type</th><th>Saved</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td><Link className="font-semibold hover:text-link" to={`/app/reports/${r.id}`}>{r.title}</Link></td>
                  <td><Badge tone={r.kind === "reconciliation" ? "blue" : "green"}>{KIND[r.kind] ?? r.kind}</Badge></td>
                  <td>{dateTime(r.createdAt)}</td>
                  <td className="text-right">
                    {canWrite ? (
                      <ConfirmButton className="btn btn-ghost btn-sm" message={`Delete the report "${r.title}"?`} confirmLabel="Delete" onConfirm={() => run(async () => { await api(`/reports/${r.id}`, { method: "DELETE" }); await reload(); await refresh(); }, "Report deleted")}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Delete {r.title}</span>
                      </ConfirmButton>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

/** The headline figures of each report kind, as label and value pairs. */
export function reportMetrics(kind: string, content: Record<string, unknown>): [string, string | number][] {
  if (Array.isArray(content.metrics)) return content.metrics as [string, number][];
  const n = (key: string) => number(Number(content[key] ?? 0));
  if (kind === "reconciliation") {
    return [
      ["Matched", n("matched")],
      ["Amount differences", n("differences")],
      ["Pairs to review", n("suggested")],
      ["Only in source", n("onlyInSource")],
      ["Only in target", n("onlyInTarget")],
      ["Repeated references", n("repeatedReferences")],
    ];
  }
  return [
    ["Rows checked", n("rowsIn")],
    ["Rows after cleaning", n("rowsOut")],
    ["Cells changed", n("changedCells")],
    ["Duplicates removed", n("removedDuplicates")],
    ["Empty rows removed", n("removedEmpty")],
    ["Quality score", `${n("score")} (${String(content.grade ?? "")})`],
    ["Missing values", n("missingValues")],
    ["Type inconsistencies", n("typeInconsistencies")],
  ];
}

function ReportView({ id }: { id: string }) {
  const { data, loading, error } = useApi<Report>(`/reports/${id}`);
  const { me } = useSession();
  if (loading && !data) return <PageLoading />;
  if (!data) return <div>{back("/app/reports", "All reports")}<ErrorNotice error={error} /></div>;

  const content = data.content;
  const metrics = reportMetrics(data.kind, content);
  const exceptions = (content.exceptions as Exception[] | undefined) ?? [];
  const columns = (content.columns as { name: string; type: string; missing: number; inconsistent: number }[] | undefined) ?? [];
  const totals = content.totals as { a: number; b: number; difference: number; matched: number; unmatchedA: number; unmatchedB: number } | undefined;

  const exportXlsx = () => {
    const summary: Cell[][] = [[{ v: data.title, s: S.title }], [`Saved ${dateTime(data.createdAt)}`], [], [{ v: "Measure", s: S.header }, { v: "Value", s: S.header }], ...metrics.map(([k, v]) => [k, v] as Cell[])];
    const sheets = [{ name: "Summary", widths: [30, 22], rows: summary }];
    if (exceptions.length) {
      sheets.push({
        name: "Exceptions",
        widths: [18, 30, 16, 16, 40],
        rows: [["Type", "Reference", "Source", "Target", "Note"].map((v) => ({ v, s: S.header })), ...exceptions.map((e) => [e.type, e.reference, e.source === null ? null : { v: e.source, s: S.money }, e.target === null ? null : { v: e.target, s: S.money }, e.note])],
      });
    }
    if (columns.length) {
      sheets.push({ name: "Columns", widths: [30, 14, 12, 16], rows: [["Column", "Type", "Missing", "Inconsistent"].map((v) => ({ v, s: S.header })), ...columns.map((c) => [c.name, c.type, c.missing, c.inconsistent])] });
    }
    download(buildXlsx(sheets), `${baseName(data.title)}-report.xlsx`, XLSX_MIME);
  };

  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHead
          back={back("/app/reports", "All reports")}
          title={data.title}
          subtitle={`${KIND[data.kind] ?? data.kind} report, saved ${dateTime(data.createdAt)}`}
          actions={
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportXlsx}><Download className="h-4 w-4" aria-hidden="true" />Excel</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" />Print or PDF</button>
            </>
          }
        />
      </div>
      <article className="print-area space-y-4">
        <header className="hidden print:block">
          <h1 className="text-xl font-bold">{data.title}</h1>
          <p className="text-sm">{me?.org?.name} · {KIND[data.kind] ?? data.kind} · {dateTime(data.createdAt)}</p>
        </header>
        {content.sample ? <p className="badge badge-amber">Sample data</p> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map(([label, value]) => <Stat key={label} label={label} value={value} />)}
        </div>
        {content.notes ? <p className="text-sm text-ink-3">{String(content.notes)}</p> : null}
        {totals ? (
          <dl className="card card-pad grid gap-3 text-sm sm:grid-cols-3">
            {([["Source total", totals.a], ["Target total", totals.b], ["Difference", totals.difference], ["Matched value", totals.matched], ["Unmatched in source", totals.unmatchedA], ["Unmatched in target", totals.unmatchedB]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-ink-3">{k}</dt><dd className="font-semibold tabular-nums">{money(v)}</dd></div>
            ))}
          </dl>
        ) : null}
        {exceptions.length ? (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Type</th><th>Reference</th><th className="num">Source</th><th className="num">Target</th><th>Note</th></tr></thead>
              <tbody>
                {exceptions.map((e, i) => (
                  <tr key={i}><td>{e.type}</td><td>{e.reference}</td><td className="num">{e.source === null ? "—" : money(e.source)}</td><td className="num">{e.target === null ? "—" : money(e.target)}</td><td>{e.note}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {columns.length ? (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Column</th><th>Type</th><th className="num">Missing</th><th className="num">Inconsistent</th></tr></thead>
              <tbody>{columns.map((c, i) => <tr key={i}><td>{c.name}</td><td>{c.type}</td><td className="num">{c.missing}</td><td className="num">{c.inconsistent}</td></tr>)}</tbody>
            </table>
          </div>
        ) : null}
      </article>
    </div>
  );
}

/* ------------------------------------------------------------------ Trackers */

const STARTERS: Record<string, { label: string; columns: string[] }> = {
  payments: { label: "Outstanding payments", columns: ["Reference", "Client or supplier", "Due date", "Amount", "Status"] },
  actions: { label: "Action log", columns: ["Action", "Owner", "Due date", "Priority", "Status"] },
  suppliers: { label: "Supplier list", columns: ["Supplier", "Contact", "Email", "Payment terms", "Notes"] },
  stock: { label: "Stock list", columns: ["Code", "Item", "Quantity", "Reorder level", "Supplier"] },
  blank: { label: "Blank", columns: ["Name", "Notes"] },
};

type TrackerInfo = { id: string; name: string; columns: string[]; updatedAt: number; rows: number };
type TrackerData = { id: string; name: string; columns: string[]; rows: { id: string; values: string[] }[] };

export function Trackers({ id }: { id?: string }) {
  if (id) return <TrackerGrid key={id} id={id} />;
  return <TrackerList />;
}

function TrackerList() {
  const { data, loading, error, reload } = useApi<{ items: TrackerInfo[] }>("/trackers");
  const { canWrite, refresh } = useSession();
  const [open, setOpen] = useState(false);
  const [starter, setStarter] = useState("payments");
  const [name, setName] = useState(STARTERS.payments.label);
  const [columns, setColumns] = useState(STARTERS.payments.columns.join(", "));
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      const list = columns.split(",").map((c) => c.trim()).filter(Boolean);
      const { id } = await api<{ id: string }>("/trackers", { method: "POST", body: { name, columns: list, templateKey: starter === "blank" ? "" : starter } });
      await refresh();
      navigate(`/app/trackers/${id}`);
    } catch (err) {
      setState({ error: errorMessage(err) });
    }
  };

  const add = canWrite ? <button type="button" className="btn btn-primary btn-sm" onClick={() => { setState({}); setOpen(true); }}><Plus className="h-4 w-4" aria-hidden="true" />New tracker</button> : null;

  return (
    <div>
      <PageHead title="Trackers" subtitle="Simple shared tables for the lists you keep in spreadsheets." actions={add} />
      <ErrorNotice error={error} retry={reload} />
      {loading && !data ? <PageLoading /> : null}
      {data && !data.items.length ? <EmptyState icon={<Table2 className="h-5 w-5" />} title="No trackers yet" text="Create a payments, action, supplier or stock tracker.">{add}</EmptyState> : null}
      {data?.items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((t) => (
            <li key={t.id}>
              <Link to={`/app/trackers/${t.id}`} className="card card-link block h-full p-4">
                <p className="font-semibold">{t.name}</p>
                <p className="mt-1 text-xs text-ink-3">{plural(t.rows, "row")} · updated {date(t.updatedAt)}</p>
                <p className="mt-2 line-clamp-2 text-xs text-ink-3">{t.columns.join(" · ")}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Modal
        title="New tracker"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" form="tracker-new" className="btn btn-primary" disabled={state.busy}>{state.busy ? "Creating" : "Create"}</button>
          </>
        }
      >
        <form id="tracker-new" className="space-y-4" onSubmit={create}>
          <SelectField
            label="Start from"
            options={Object.entries(STARTERS).map(([value, s]) => ({ value, label: s.label }))}
            value={starter}
            onChange={(e) => { const next = STARTERS[e.target.value]; setStarter(e.target.value); setName(next.label === "Blank" ? "" : next.label); setColumns(next.columns.join(", ")); }}
          />
          <TextField label="Name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Columns" required value={columns} onChange={(e) => setColumns(e.target.value)} help="Separate column names with commas. Up to 30." />
          <ErrorNotice error={state.error} />
        </form>
      </Modal>
    </div>
  );
}

function TrackerGrid({ id }: { id: string }) {
  const { data, loading, error, reload } = useApi<TrackerData>(`/trackers/${id}`);
  const { canWrite, refresh } = useSession();
  const toast = useToast();
  const { busy, run } = useAction();
  const [rows, setRows] = useState<TrackerData["rows"]>([]);
  useEffect(() => {
    if (data) setRows(data.rows);
  }, [data]);

  if (loading && !data) return <PageLoading />;
  if (!data) return <div>{back("/app/trackers", "All trackers")}<ErrorNotice error={error} /></div>;

  const edit = (rowId: string, column: number, value: string) => setRows((list) => list.map((r) => (r.id === rowId ? { ...r, values: r.values.map((v, i) => (i === column ? value : v)) } : r)));
  const save = async (rowId: string) => {
    const row = rows.find((r) => r.id === rowId);
    const original = data.rows.find((r) => r.id === rowId);
    if (!row || (original && original.values.join("\u0001") === row.values.join("\u0001"))) return;
    try {
      await api(`/trackers/${id}/rows/${rowId}`, { method: "PATCH", body: { values: row.values } });
      if (original) original.values = [...row.values];
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };
  const addRow = () =>
    run(async () => {
      const values = data.columns.map(() => "");
      const { ids } = await api<{ ids: string[] }>(`/trackers/${id}/rows`, { method: "POST", body: { values } });
      const row = { id: ids[0], values };
      data.rows.push({ ...row, values: [...values] });
      setRows((list) => [...list, row]);
    });
  const removeRow = (rowId: string) =>
    run(async () => {
      await api(`/trackers/${id}/rows/${rowId}`, { method: "DELETE" });
      setRows((list) => list.filter((r) => r.id !== rowId));
    });
  const importFile = async (file: File) => {
    await run(async () => {
      const table = await readTable(file);
      const index = data.columns.map((c) => table.headers.findIndex((h) => h.trim().toLowerCase() === c.trim().toLowerCase()));
      const matched = index.some((i) => i >= 0);
      const incoming = table.rows.filter((r) => r.some((v) => v.trim())).map((r) => data.columns.map((_, c) => (matched ? (index[c] >= 0 ? r[index[c]] ?? "" : "") : r[c] ?? "")));
      for (let i = 0; i < incoming.length; i += 500) await api(`/trackers/${id}/rows`, { method: "POST", body: { rows: incoming.slice(i, i + 500) } });
      await reload();
    }, "Rows imported");
  };

  const exportAs = (kind: "xlsx" | "csv") => {
    const values = rows.map((r) => r.values);
    if (kind === "csv") return download(toCsv(data.columns, values), `${baseName(data.name)}.csv`, "text/csv;charset=utf-8");
    const widths = data.columns.map((c, i) => Math.min(48, Math.max(12, c.length + 2, ...values.map((r) => (r[i] ?? "").length + 2))));
    download(buildXlsx([{ name: data.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Tracker", widths, freeze: 1, filter: true, rows: [data.columns.map((v) => ({ v, s: S.header })), ...values] }]), `${baseName(data.name)}.xlsx`, XLSX_MIME);
  };

  return (
    <div>
      <PageHead
        back={back("/app/trackers", "All trackers")}
        title={data.name}
        subtitle={`${plural(rows.length, "row")}. Changes save when you leave a cell.`}
        actions={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportAs("xlsx")}><FileSpreadsheet className="h-4 w-4" aria-hidden="true" />Excel</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportAs("csv")}><Download className="h-4 w-4" aria-hidden="true" />CSV</button>
            {canWrite ? (
              <label className={`btn btn-secondary btn-sm ${busy ? "opacity-50" : ""}`}>
                <Upload className="h-4 w-4" aria-hidden="true" />Import
                <input type="file" className="sr-only" accept={ACCEPT_TABLES} disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ""; }} />
              </label>
            ) : null}
            {canWrite ? (
              <ConfirmButton message={`Delete "${data.name}" and all its rows?`} confirmLabel="Delete tracker" onConfirm={() => run(async () => { await api(`/trackers/${id}`, { method: "DELETE" }); await refresh(); navigate("/app/trackers"); })}>
                Delete
              </ConfirmButton>
            ) : null}
          </>
        }
      />
      <ErrorNotice error={error} />
      <div className="card table-wrap">
        <table className="table">
          <thead><tr>{data.columns.map((c) => <th key={c} scope="col">{c}</th>)}<th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={row.id}>
                {data.columns.map((c, i) => (
                  <td key={c} className="!p-1">
                    <input className="input input-sm min-w-32 !border-transparent !bg-transparent focus:!bg-surface" aria-label={`${c}, row ${r + 1}`} readOnly={!canWrite} value={row.values[i] ?? ""} onChange={(e) => edit(row.id, i, e.target.value)} onBlur={() => void save(row.id)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                  </td>
                ))}
                <td className="!p-1 text-right">
                  {canWrite ? <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Delete row ${r + 1}`} onClick={() => void removeRow(row.id)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button> : null}
                </td>
              </tr>
            ))}
            {!rows.length ? <tr><td colSpan={data.columns.length + 1} className="!py-8 text-center text-sm text-ink-3">No rows yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {canWrite ? <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void addRow()} disabled={busy}><Plus className="h-4 w-4" aria-hidden="true" />Add row</button> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Files */

type FileRow = { id: string; name: string; size: number; kind: string; rows: number; columns: number; createdAt: number };

export function Files() {
  const { data, loading, error, reload } = useApi<{ items: FileRow[] }>("/files");
  const { canWrite } = useSession();
  const { run } = useAction();
  return (
    <div>
      <PageHead title="Files" subtitle="A record of the files you have processed. The files themselves are never uploaded." />
      <ErrorNotice error={error} retry={reload} />
      {loading && !data ? <PageLoading /> : null}
      {data && !data.items.length ? <EmptyState icon={<FileSpreadsheet className="h-5 w-5" />} title="No file history" text="Saved runs list their source files here." /> : null}
      {data?.items.length ? (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>File</th><th>Type</th><th className="num">Rows</th><th className="num">Columns</th><th className="num">Size</th><th>Processed</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data.items.map((f) => (
                <tr key={f.id}>
                  <td className="font-semibold">{f.name}</td>
                  <td className="uppercase">{f.kind}</td>
                  <td className="num">{number(f.rows)}</td>
                  <td className="num">{number(f.columns)}</td>
                  <td className="num">{fileSize(f.size)}</td>
                  <td>{dateTime(f.createdAt)}</td>
                  <td className="text-right">
                    {canWrite ? (
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Remove ${f.name} from history`} onClick={() => void run(async () => { await api(`/files/${f.id}`, { method: "DELETE" }); await reload(); }, "Removed from history")}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
