/** Small shared building blocks. Styling lives in src/styles/app.css. */
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert, Upload, X } from "lucide-react";
import { ApiError, api, errorMessage } from "../lib/api";
import { navigate } from "../lib/router";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-3" role="status">
      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}

export function PageLoading() {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <Spinner />
    </div>
  );
}

export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null; loading: boolean }>({ data: null, error: null, loading: Boolean(path) });
  const ticket = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const id = ++ticket.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await api<T>(path);
      if (id === ticket.current) setState({ data, error: null, loading: false });
    } catch (e) {
      if (id === ticket.current) setState({ data: null, error: e instanceof ApiError ? e : new ApiError(errorMessage(e), 0), loading: false });
    }
  }, [path]);
  useEffect(() => {
    setState({ data: null, error: null, loading: Boolean(path) });
    void load();
  }, [load, path]);
  const setData = useCallback((update: (data: T) => T) => setState((s) => (s.data ? { ...s, data: update(s.data) } : s)), []);
  return { ...state, reload: load, setData };
}

type Tone = "info" | "success" | "warning" | "error";
const toneIcon = { info: Info, success: CircleCheck, warning: TriangleAlert, error: CircleAlert };
const toneClass: Record<Tone, string> = {
  info: "border-[rgb(var(--info)/.3)] bg-[rgb(var(--info-tint))] text-[rgb(var(--info))]",
  success: "border-[rgb(var(--success)/.3)] bg-success-tint text-success",
  warning: "border-[rgb(var(--warning)/.3)] bg-[rgb(var(--warning-tint))] text-[rgb(var(--warning))]",
  error: "border-[rgb(var(--error)/.3)] bg-[rgb(var(--error-tint))] text-[rgb(var(--error))]",
};

export function Notice({ tone = "info", title, children, action }: { tone?: Tone; title?: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = toneIcon[tone];
  return (
    <div className={`flex flex-wrap items-start gap-3 rounded-lg border p-4 text-sm ${toneClass[tone]}`} role={tone === "error" ? "alert" : "status"}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={`text-ink-2 ${title ? "mt-1" : ""}`}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

/** Shows a fetch error, turning plan limits into an upgrade prompt. */
export function ErrorNotice({ error, retry }: { error: ApiError | string | null | undefined; retry?: () => void }) {
  if (!error) return null;
  const message = typeof error === "string" ? error : error.message;
  const code = typeof error === "string" ? undefined : error.code;
  if (code === "upgrade_required" || code === "purchase_required") {
    return (
      <Notice tone="warning" title="Upgrade to continue" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate("/app/subscription")}>View plans</button>}>
        {message}
      </Notice>
    );
  }
  return (
    <Notice tone="error" action={retry ? <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>Try again</button> : undefined}>
      {message}
    </Notice>
  );
}

export function EmptyState({ icon, title, text, children }: { icon?: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="card grid place-items-center gap-3 border-dashed px-6 py-12 text-center">
      {icon ? <span className="grid h-12 w-12 place-items-center rounded-lg bg-accent-tint text-accent" aria-hidden="true">{icon}</span> : null}
      <h2 className="text-lg font-semibold">{title}</h2>
      {text ? <p className="max-w-md text-sm text-ink-3">{text}</p> : null}
      {children ? <div className="mt-1 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  );
}

export function PageHead({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back}
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-ink-3">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "blue" | "green" | "red" | "amber" }) {
  const color = tone === "green" ? "text-success" : tone === "red" ? "text-[rgb(var(--error))]" : tone === "amber" ? "text-[rgb(var(--warning))]" : tone === "blue" ? "text-accent" : "text-ink";
  return (
    <div className="card card-pad">
      <p className="text-xs font-semibold text-ink-3">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
}

export function Progress({ label, value, max }: { label: string; value: number; max: number }) {
  const unlimited = max >= 1_000_000_000;
  const ratio = unlimited ? 0 : Math.min(1, value / Math.max(1, max));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-ink-2">{label}</span>
        <span className="tabular-nums text-ink-3">{value.toLocaleString("en-ZA")} {unlimited ? "" : `of ${max.toLocaleString("en-ZA")}`}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-surface-3" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={unlimited ? undefined : max}>
        <div className={`h-full rounded-pill ${ratio >= 0.9 ? "bg-[rgb(var(--warning))]" : "bg-accent"}`} style={{ width: `${unlimited ? 4 : Math.max(value ? 3 : 0, ratio * 100)}%` }} />
      </div>
    </div>
  );
}

export function Field({ label, help, error, children, htmlFor, required }: { label: string; help?: ReactNode; error?: string; children: ReactNode; htmlFor?: string; required?: boolean }) {
  return (
    <div>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required ? <span className="text-[rgb(var(--error))]" aria-hidden="true"> *</span> : null}
      </label>
      {children}
      {help ? <p className="field-help">{help}</p> : null}
      {error ? <p className="field-error" role="alert">{error}</p> : null}
    </div>
  );
}

/** Labelled input that wires up its own id. */
type TextFieldProps = { label: string; help?: ReactNode; error?: string; multiline?: boolean; onChange?: (event: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> &
  Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange">;

export function TextField({ label, help, error, multiline, ...props }: TextFieldProps) {
  const auto = useId();
  const id = props.id ?? auto;
  return (
    <Field label={label} help={help} error={error} htmlFor={id} required={props.required}>
      {multiline ? <textarea {...props} id={id} className={`input ${props.className ?? ""}`} /> : <input {...props} id={id} className={`input ${props.className ?? ""}`} />}
    </Field>
  );
}

export function SelectField({ label, help, options, placeholder, ...props }: { label: string; help?: ReactNode; options: readonly (string | { value: string; label: string })[]; placeholder?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const id = props.id ?? auto;
  return (
    <Field label={label} help={help} htmlFor={id} required={props.required}>
      <select {...props} id={id} className={`input ${props.className ?? ""}`}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </Field>
  );
}

export function Modal({ title, open, onClose, children, footer, wide }: { title: string; open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`m-auto max-h-[92vh] w-[calc(100%-1.5rem)] rounded-lg border border-line bg-surface p-0 text-ink shadow-4 backdrop:bg-[rgb(2_6_23/.55)] ${wide ? "max-w-3xl" : "max-w-xl"}`}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
        <h2 id={titleId} className="text-base font-semibold">{title}</h2>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
      </div>
      <div className="px-5 py-4">{children}</div>
      {footer ? <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-line bg-surface px-5 py-3">{footer}</div> : null}
    </dialog>
  );
}

type Toast = { id: number; tone: Tone; message: string };
const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Tone = "success") => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-3), { id, tone, message }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), tone === "error" ? 7000 : 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((toast) => {
          const Icon = toneIcon[toast.tone];
          return (
            <div key={toast.id} className="animate-rise pointer-events-auto flex max-w-md items-start gap-2 rounded-lg bg-inverse px-4 py-3 text-sm text-on-inverse shadow-4">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {toast.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Run an async action with a busy flag and toast on failure. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (action: () => Promise<unknown>, success?: string) => {
      setBusy(true);
      try {
        await action();
        if (success) toast(success);
        return true;
      } catch (e) {
        toast(errorMessage(e), "error");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return { busy, run };
}

export function ConfirmButton({ onConfirm, children, confirmLabel = "Confirm", className = "btn btn-danger btn-sm", message }: { onConfirm: () => void | Promise<unknown>; children: ReactNode; confirmLabel?: string; className?: string; message: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      <Modal
        title="Please confirm"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={() => { setOpen(false); void onConfirm(); }}>{confirmLabel}</button>
          </>
        }
      >
        <p className="text-sm text-ink-2">{message}</p>
      </Modal>
    </>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { key: T; label: string; count?: number }[]; value: T; onChange: (key: T) => void; label: string }) {
  return (
    <div className="relative flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={value === tab.key}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${value === tab.key ? "border-accent text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
          {tab.count !== undefined ? <span className="ml-1.5 rounded-pill bg-surface-2 px-1.5 py-0.5 text-2xs text-ink-2">{tab.count.toLocaleString("en-ZA")}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Dropzone({ accept, onFile, title, hint, busy, fileName, children }: { accept: string; onFile: (file: File) => void; title: string; hint?: string; busy?: boolean; fileName?: string; children?: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const id = useId();
  const take = useMemo(
    () => (files: FileList | null) => {
      const file = files?.[0];
      if (file) onFile(file);
    },
    [onFile],
  );
  return (
    <div
      className={`rounded-lg border-2 border-dashed p-6 text-center transition-colors ${over ? "border-accent bg-accent-tint" : "border-line-strong bg-surface"}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files);
      }}
      aria-busy={busy}
    >
      <input ref={input} id={id} type="file" accept={accept} className="sr-only" onChange={(event) => { take(event.target.files); event.target.value = ""; }} />
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-lg bg-accent-tint text-accent" aria-hidden="true">
        {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
      </span>
      <p className="mt-3 font-semibold">{fileName ?? title}</p>
      {hint ? <p className="mx-auto mt-1 max-w-md text-sm text-ink-3">{hint}</p> : null}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Reading file" : fileName ? "Choose another file" : "Choose file"}
        </button>
        {children}
      </div>
    </div>
  );
}

export function DataPreview({ headers, rows, limit = 20, caption }: { headers: string[]; rows: string[][]; limit?: number; caption?: string }) {
  return (
    <div className="card overflow-hidden">
      <div className="relative max-h-96 overflow-auto">
        <table className="table">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="sticky top-0 bg-surface">
            <tr>
              {headers.map((h, i) => (
                <th key={i} scope="col">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((row, r) => (
              <tr key={r}>
                {headers.map((_, c) => (
                  <td key={c} className="max-w-64 truncate" title={row[c]}>{row[c] || <span className="text-ink-3">—</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-3 py-2 text-xs text-ink-3">
        Showing {Math.min(limit, rows.length).toLocaleString("en-ZA")} of {rows.length.toLocaleString("en-ZA")} rows
      </p>
    </div>
  );
}

export function Badge({ tone, children }: { tone?: "blue" | "green" | "red" | "amber"; children: ReactNode }) {
  return <span className={`badge ${tone ? `badge-${tone}` : ""}`}>{children}</span>;
}
