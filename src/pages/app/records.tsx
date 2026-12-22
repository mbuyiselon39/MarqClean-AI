/** Forms, tables and boards for workspace records, driven by shared/records.ts. */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { lineTotals, RECORD_DEFS, type FieldDef, type FormQuestion, type LineItem, type RecordType } from "../../../shared/records";
import { api, errorMessage } from "../../lib/api";
import { date, money, today } from "../../lib/format";
import { useSession } from "../../lib/session";
import { Badge, EmptyState, ErrorNotice, Modal, Notice, PageHead, PageLoading, SelectField, Tabs, TextField, useApi, useToast } from "../../ui/kit";

export type Rec = { id: string; type: RecordType; createdAt: number; updatedAt: number; sample: boolean; data: Record<string, unknown> };
export type RefOption = { id: string; title: string; data: Record<string, unknown> };
export type Refs = Partial<Record<RecordType, RefOption[]>>;

export const titleOf = (rec: Pick<Rec, "type" | "data">) => String(rec.data[RECORD_DEFS[rec.type].title] ?? "Untitled") || "Untitled";

export const refTitle = (refs: Refs, type: RecordType, id: unknown) => refs[type]?.find((o) => o.id === id)?.title ?? (id ? "Removed" : "");

export function useRecords(type: RecordType, query = "") {
  const state = useApi<{ items: Rec[] }>(`/records/${type}${query}`);
  return { ...state, items: state.data?.items ?? [] };
}

/** Load the lists used by reference fields. */
export function useRefs(types: RecordType[]) {
  const key = [...new Set(types)].sort().join(",");
  const [refs, setRefs] = useState<Refs>({});
  const load = useCallback(async () => {
    const list = key ? (key.split(",") as RecordType[]) : [];
    const results = await Promise.all(list.map((type) => api<{ items: Rec[] }>(`/records/${type}`).catch(() => ({ items: [] as Rec[] }))));
    setRefs(Object.fromEntries(list.map((type, i) => [type, results[i].items.map((r) => ({ id: r.id, title: titleOf(r), data: r.data }))])) as Refs);
  }, [key]);
  useEffect(() => {
    void load();
  }, [load]);
  return { refs, reloadRefs: load };
}

export const refTypes = (type: RecordType) => RECORD_DEFS[type].fields.flatMap((f) => (f.type === "ref" && f.ref ? [f.ref] : []));

export function OptionBadge({ type, field, value }: { type: RecordType; field: string; value: unknown }) {
  const option = RECORD_DEFS[type].fields.find((f) => f.key === field)?.options?.find((o) => o.value === value);
  if (!option) return value ? <span>{String(value)}</span> : <span className="text-ink-3">—</span>;
  return <Badge tone={option.tone}>{option.label}</Badge>;
}

export function cellValue(rec: Rec, field: FieldDef, refs: Refs, currency: string): ReactNode {
  const value = rec.data[field.key];
  if (field.type === "select") return <OptionBadge type={rec.type} field={field.key} value={value} />;
  if (value === null || value === undefined || value === "") return <span className="text-ink-3">—</span>;
  if (field.type === "money") return <span className="tabular-nums">{money(Number(value), String(rec.data.currency ?? currency))}</span>;
  if (field.type === "date") return date(String(value));
  if (field.type === "ref") return refTitle(refs, field.ref!, value);
  if (field.type === "number") return <span className="tabular-nums">{String(value)}</span>;
  return <span className="line-clamp-2">{String(value)}</span>;
}

/* ------------------------------------------------------------------ Form */

type Values = Record<string, unknown>;

function startValues(type: RecordType, record: Rec | null, presets: Values) {
  const values: Values = {};
  for (const field of RECORD_DEFS[type].fields) {
    const current = record ? record.data[field.key] : (presets[field.key] ?? field.initial ?? (field.type === "date" && field.required ? today() : undefined));
    if (field.type === "lines") values[field.key] = Array.isArray(current) ? current : [{ description: "", quantity: 1, unitPrice: 0 }];
    else if (field.type === "formFields") values[field.key] = Array.isArray(current) ? current : [{ id: "q1", label: "Your name", type: "text", required: true }, { id: "q2", label: "Email address", type: "email", required: true }, { id: "q3", label: "How can we help?", type: "textarea", required: true }];
    else values[field.key] = current === null || current === undefined ? "" : String(current);
  }
  return values;
}

function LinesEditor({ items, onChange, taxRate, currency }: { items: LineItem[]; onChange: (items: LineItem[]) => void; taxRate: number; currency: string }) {
  const update = (index: number, patch: Partial<LineItem>) => onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const totals = lineTotals(items, taxRate);
  return (
    <fieldset className="rounded-lg border border-line p-3">
      <legend className="field-label px-1">Line items</legend>
      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="grid grid-cols-[1fr_5rem_7rem_auto] gap-2 max-sm:grid-cols-[1fr_1fr_auto]">
            <input className="input input-sm max-sm:col-span-3" aria-label={`Line ${index + 1} description`} placeholder="Description" value={item.description} onChange={(e) => update(index, { description: e.target.value })} />
            <input className="input input-sm" type="number" min="0" step="any" aria-label={`Line ${index + 1} quantity`} value={item.quantity} onChange={(e) => update(index, { quantity: e.target.value === "" ? 0 : Number(e.target.value) })} />
            <input className="input input-sm" type="number" min="0" step="any" aria-label={`Line ${index + 1} unit price`} value={item.unitPrice} onChange={(e) => update(index, { unitPrice: e.target.value === "" ? 0 : Number(e.target.value) })} />
            <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Remove line ${index + 1}`} onClick={() => onChange(items.filter((_, i) => i !== index))} disabled={items.length === 1}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange([...items, { description: "", quantity: 1, unitPrice: 0 }])} disabled={items.length >= 100}>
          <Plus className="h-4 w-4" aria-hidden="true" />Add line
        </button>
        <dl className="grid grid-cols-2 gap-x-6 text-right text-sm tabular-nums">
          <dt className="text-ink-3">Subtotal</dt><dd>{money(totals.subtotal, currency)}</dd>
          <dt className="text-ink-3">VAT / tax</dt><dd>{money(totals.tax, currency)}</dd>
          <dt className="font-semibold">Total</dt><dd className="font-semibold">{money(totals.total, currency)}</dd>
        </dl>
      </div>
    </fieldset>
  );
}

const QUESTION_TYPES = [
  { value: "text", label: "Short answer" },
  { value: "textarea", label: "Long answer" },
  { value: "email", label: "Email address" },
  { value: "tel", label: "Phone number" },
  { value: "select", label: "Choice list" },
];

function QuestionsEditor({ items, onChange }: { items: FormQuestion[]; onChange: (items: FormQuestion[]) => void }) {
  const update = (index: number, patch: Partial<FormQuestion>) => onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <fieldset className="rounded-lg border border-line p-3">
      <legend className="field-label px-1">Questions</legend>
      <ol className="space-y-3">
        {items.map((q, index) => (
          <li key={q.id} className="rounded-md border border-line p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_11rem_auto]">
              <input className="input input-sm" aria-label={`Question ${index + 1}`} placeholder="Question" value={q.label} onChange={(e) => update(index, { label: e.target.value })} />
              <select className="input input-sm" aria-label={`Question ${index + 1} type`} value={q.type} onChange={(e) => update(index, { type: e.target.value as FormQuestion["type"] })}>
                {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Remove question ${index + 1}`} onClick={() => onChange(items.filter((_, i) => i !== index))}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {q.type === "select" ? <input className="input input-sm mt-2" aria-label={`Question ${index + 1} choices`} placeholder="Choices, separated by commas" value={q.options ?? ""} onChange={(e) => update(index, { options: e.target.value })} /> : null}
            <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={q.required} onChange={(e) => update(index, { required: e.target.checked })} />Required</label>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-secondary btn-sm mt-3" disabled={items.length >= 30} onClick={() => onChange([...items, { id: `q${Date.now().toString(36)}`, label: "", type: "text", required: false }])}>
        <Plus className="h-4 w-4" aria-hidden="true" />Add question
      </button>
    </fieldset>
  );
}

export function RecordModal({ type, open, record, presets = {}, hidden = [], title, onClose, onSaved }: {
  type: RecordType;
  open: boolean;
  record: Rec | null;
  presets?: Values;
  hidden?: string[];
  title?: string;
  onClose: () => void;
  onSaved: (saved: Rec) => void;
}) {
  const def = RECORD_DEFS[type];
  const { me } = useSession();
  const toast = useToast();
  const { refs } = useRefs(open ? refTypes(type) : []);
  const [values, setValues] = useState<Values>({});
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});

  useEffect(() => {
    if (open) {
      setValues(startValues(type, record, presets));
      setState({});
    }
    // Presets are read when the dialog opens only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record, type]);

  const set = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }));
  const currency = String(values.currency || me?.org?.currency || "ZAR");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: Values = {};
    for (const field of def.fields) {
      if (field.key === def.amount && field.help) continue; // calculated by the server
      let value = values[field.key];
      if (field.type === "lines") value = (value as LineItem[]).filter((l) => l.description.trim() || l.unitPrice);
      if (!record && (value === "" || value === undefined)) continue;
      payload[field.key] = value;
    }
    setState({ busy: true });
    try {
      const { item } = await api<{ item: Rec }>(record ? `/records/${type}/${record.id}` : `/records/${type}`, { method: record ? "PATCH" : "POST", body: payload });
      toast(`${def.singular} saved`);
      onSaved(item);
      onClose();
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  const fields = def.fields.filter((f) => !hidden.includes(f.key) && !(f.key === def.amount && f.help));
  const formId = `record-${type}`;

  return (
    <Modal
      title={title ?? `${record ? "Edit" : "New"} ${def.singular.toLowerCase()}`}
      open={open}
      onClose={onClose}
      wide={fields.some((f) => f.type === "lines" || f.type === "formFields")}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={state.busy}>{state.busy ? "Saving" : "Save"}</button>
        </>
      }
    >
      <form id={formId} className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        {fields.map((field) => {
          const wide = field.type === "textarea" || field.type === "lines" || field.type === "formFields" || field.key === def.title;
          const common = { label: field.label, required: field.required, help: field.help };
          let control: ReactNode;
          if (field.type === "lines") {
            control = <LinesEditor items={(values[field.key] as LineItem[]) ?? []} onChange={(items) => set(field.key, items)} taxRate={Number(values.tax_rate || 0)} currency={currency} />;
          } else if (field.type === "formFields") {
            control = <QuestionsEditor items={(values[field.key] as FormQuestion[]) ?? []} onChange={(items) => set(field.key, items)} />;
          } else if (field.type === "select" || field.type === "ref") {
            const options = field.type === "ref" ? (refs[field.ref!] ?? []).map((o) => ({ value: o.id, label: o.title })) : field.options!;
            control = (
              <SelectField {...common} options={options} placeholder={field.required && field.initial !== undefined ? undefined : field.type === "ref" ? (field.required ? "Choose" : "None") : "—"} value={String(values[field.key] ?? "")} onChange={(e) => set(field.key, e.target.value)} />
            );
          } else {
            const inputType = field.type === "number" || field.type === "money" ? "number" : field.type === "date" ? "date" : field.type === "email" ? "email" : field.type === "tel" ? "tel" : "text";
            control = (
              <TextField {...common} multiline={field.type === "textarea"} type={field.type === "textarea" ? undefined : inputType} step={inputType === "number" ? "any" : undefined} min={inputType === "number" ? 0 : undefined} maxLength={field.max} value={String(values[field.key] ?? "")} onChange={(e) => set(field.key, e.target.value)} />
            );
          }
          return <div key={field.key} className={wide ? "sm:col-span-2" : ""}>{control}</div>;
        })}
        {state.error ? <div className="sm:col-span-2"><Notice tone="error">{state.error}</Notice></div> : null}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Delete */

export function useDelete() {
  const toast = useToast();
  return async (rec: Rec) => {
    try {
      await api(`/records/${rec.type}/${rec.id}`, { method: "DELETE" });
      toast(`${RECORD_DEFS[rec.type].singular} deleted`);
      return true;
    } catch (e) {
      toast(errorMessage(e), "error");
      return false;
    }
  };
}

/* ------------------------------------------------------------------ Table and board */

export function RecordTable({ type, items, refs, onOpen, columns, actions }: {
  type: RecordType;
  items: Rec[];
  refs: Refs;
  onOpen: (rec: Rec) => void;
  columns?: string[];
  actions?: (rec: Rec) => ReactNode;
}) {
  const def = RECORD_DEFS[type];
  const { me } = useSession();
  const fields = columns ? columns.map((k) => def.fields.find((f) => f.key === k)!) : def.fields.filter((f) => f.column);
  return (
    <div className="card table-wrap">
      <table className="table">
        <thead>
          <tr>
            {fields.map((f) => <th key={f.key} scope="col" className={f.type === "money" || f.type === "number" ? "num" : ""}>{f.label}</th>)}
            {actions ? <th scope="col"><span className="sr-only">Actions</span></th> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((rec) => (
            <tr key={rec.id}>
              {fields.map((f, i) => (
                <td key={f.key} className={f.type === "money" || f.type === "number" ? "num" : ""}>
                  {i === 0 ? (
                    <button type="button" className="text-left font-semibold text-ink hover:text-link" onClick={() => onOpen(rec)}>
                      {f.type === "date" ? date(String(rec.data[f.key] ?? "")) : f.type === "ref" ? refTitle(refs, f.ref!, rec.data[f.key]) : String(rec.data[f.key] ?? "Untitled")}
                      {rec.sample ? <span className="badge badge-amber ml-2">Sample</span> : null}
                    </button>
                  ) : cellValue(rec, f, refs, me?.org?.currency ?? "ZAR")}
                </td>
              ))}
              {actions ? <td className="whitespace-nowrap text-right">{actions(rec)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Board({ type, items, refs, onOpen, onMove }: { type: RecordType; items: Rec[]; refs: Refs; onOpen: (rec: Rec) => void; onMove: (rec: Rec, status: string) => void }) {
  const def = RECORD_DEFS[type];
  const statusField = def.fields.find((f) => f.key === def.status)!;
  const { me, canWrite } = useSession();
  const currency = me?.org?.currency ?? "ZAR";
  const details = def.fields.filter((f) => f.column && f.key !== def.title && f.key !== def.status).slice(0, 3);
  return (
    <div className="relative flex gap-3 overflow-x-auto pb-2">
      {statusField.options!.map((option) => {
        const column = items.filter((r) => r.data[statusField.key] === option.value);
        const total = def.amount ? column.reduce((sum, r) => sum + (Number(r.data[def.amount!]) || 0), 0) : 0;
        return (
          <section key={option.value} className="w-64 shrink-0 rounded-lg bg-surface-2 p-2" aria-label={option.label}>
            <h3 className="flex items-center justify-between gap-2 px-1 py-1 text-sm font-semibold">
              <span>{option.label}</span>
              <span className="text-xs font-normal text-ink-3">{column.length}{total ? ` · ${money(total, currency, 0)}` : ""}</span>
            </h3>
            <ul className="mt-1 space-y-2">
              {column.map((rec) => (
                <li key={rec.id} className="card p-3">
                  <button type="button" className="text-left text-sm font-semibold hover:text-link" onClick={() => onOpen(rec)}>{titleOf(rec)}</button>
                  <dl className="mt-1 space-y-0.5 text-xs text-ink-3">
                    {details.map((f) => (rec.data[f.key] ? <div key={f.key}><dt className="sr-only">{f.label}</dt><dd>{cellValue(rec, f, refs, currency)}</dd></div> : null))}
                  </dl>
                  {canWrite ? (
                    <select className="input input-sm mt-2" aria-label={`Move ${titleOf(rec)} to`} value={String(rec.data[statusField.key] ?? "")} onChange={(e) => onMove(rec, e.target.value)}>
                      {statusField.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : null}
                </li>
              ))}
              {!column.length ? <li className="px-1 py-3 text-center text-xs text-ink-3">Nothing here</li> : null}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ List page */

export function RecordsPage({ type, title, subtitle, onOpen, board, boardFirst, presets, parentQuery, headless, actions, intro, emptyText }: {
  type: RecordType;
  title?: string;
  subtitle?: ReactNode;
  /** Open a record on its own page instead of the edit dialog. */
  onOpen?: (rec: Rec) => void;
  board?: boolean;
  boardFirst?: boolean;
  presets?: Values;
  parentQuery?: string;
  /** Render without the page heading (for tabs and detail pages). */
  headless?: boolean;
  actions?: ReactNode;
  intro?: ReactNode;
  emptyText?: string;
}) {
  const def = RECORD_DEFS[type];
  const { canWrite } = useSession();
  const { items, loading, error, reload, setData } = useRecords(type, parentQuery ? `?parent=${encodeURIComponent(parentQuery)}` : "");
  const { refs } = useRefs(refTypes(type));
  const remove = useDelete();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useState<"table" | "board">(boardFirst ? "board" : "table");
  const [editing, setEditing] = useState<{ record: Rec | null } | null>(null);
  const statusField = def.fields.find((f) => f.key === def.status);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((r) => (!status || r.data[def.status!] === status) && (!q || JSON.stringify(r.data).toLowerCase().includes(q) || Object.values(refs).some((list) => list?.some((o) => Object.values(r.data).includes(o.id) && o.title.toLowerCase().includes(q)))));
  }, [items, query, status, def.status, refs]);

  const move = async (rec: Rec, value: string) => {
    setData((d) => ({ items: d.items.map((i) => (i.id === rec.id ? { ...i, data: { ...i.data, [def.status!]: value } } : i)) }));
    try {
      await api(`/records/${type}/${rec.id}`, { method: "PATCH", body: { [def.status!]: value } });
    } catch (e) {
      toast(errorMessage(e), "error");
      void reload();
    }
  };

  const open = (rec: Rec) => (onOpen ? onOpen(rec) : setEditing({ record: rec }));
  const addButton = canWrite ? (
    <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({ record: null })}>
      <Plus className="h-4 w-4" aria-hidden="true" />New {def.singular.toLowerCase()}
    </button>
  ) : null;

  return (
    <div>
      {headless ? null : <PageHead title={title ?? def.plural} subtitle={subtitle} actions={<>{actions}{addButton}</>} />}
      {intro}
      {items.length ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="relative min-w-48 flex-1 sm:max-w-xs">
            <span className="sr-only">Search {def.plural.toLowerCase()}</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <input type="search" className="input input-sm !pl-8" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {statusField?.options && view === "table" ? (
            <select className="input input-sm !w-auto" aria-label={`Filter by ${statusField.label.toLowerCase()}`} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All {statusField.label.toLowerCase()}</option>
              {statusField.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : null}
          {board ? <Tabs label="View" value={view} onChange={setView} tabs={[{ key: "table", label: "Table" }, { key: "board", label: "Board" }]} /> : null}
          {headless ? <div className="ml-auto flex gap-2">{actions}{addButton}</div> : null}
        </div>
      ) : headless && (addButton || actions) ? <div className="mb-3 flex justify-end gap-2">{actions}{addButton}</div> : null}

      <ErrorNotice error={error} retry={reload} />
      {loading && !items.length ? <PageLoading /> : null}
      {!loading && !error && !items.length ? (
        <EmptyState title={`No ${def.plural.toLowerCase()} yet`} text={emptyText}>
          {addButton}
        </EmptyState>
      ) : null}
      {items.length ? (
        view === "board" && board ? (
          <Board type={type} items={filtered} refs={refs} onOpen={open} onMove={move} />
        ) : filtered.length ? (
          <RecordTable
            type={type}
            items={filtered}
            refs={refs}
            onOpen={open}
            actions={canWrite ? (rec) => (
              <DeleteButton rec={rec} onDelete={async () => { if (await remove(rec)) void reload(); }} />
            ) : undefined}
          />
        ) : <p className="py-8 text-center text-sm text-ink-3">No matches.</p>
      ) : null}

      <RecordModal
        type={type}
        open={Boolean(editing)}
        record={editing?.record ?? null}
        presets={presets}
        onClose={() => setEditing(null)}
        onSaved={() => void reload()}
      />
    </div>
  );
}

export function DeleteButton({ rec, onDelete, label }: { rec: Rec; onDelete: () => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const name = titleOf(rec);
  return (
    <>
      <button type="button" className={label ? "btn btn-danger btn-sm" : "btn btn-ghost btn-sm btn-icon"} aria-label={label ? undefined : `Delete ${name}`} title="Delete" onClick={() => setOpen(true)}>
        <Trash2 className="h-4 w-4" aria-hidden="true" />{label}
      </button>
      <Modal
        title={`Delete ${RECORD_DEFS[rec.type].singular.toLowerCase()}?`}
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={() => { setOpen(false); onDelete(); }}>Delete</button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          {name ? <strong>{name.slice(0, 120)}</strong> : "This record"} will be permanently deleted{rec.type === "project" ? " with its tasks and time entries" : rec.type === "form" ? " with its submissions" : rec.type === "ticket" ? " with its replies" : ""}.
        </p>
      </Modal>
    </>
  );
}

