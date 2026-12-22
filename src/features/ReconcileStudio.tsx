/** Match two tables (for example a bank statement and a ledger) and report exceptions. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Lock } from "lucide-react";
import { guessSide, matchTransactions, type Line, type Pair, type SideMap } from "../../shared/matcher";
import { ACCEPT_TABLES, download, fileSize, readTable, toXlsx, XLSX_MIME, type Table } from "../lib/files";
import { money } from "../lib/format";
import { takeHandoff } from "../lib/handoff";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import { DataPreview, Dropzone, Field, Notice, Stat, Tabs } from "../ui/kit";
import SaveRun from "./SaveRun";
import { SAMPLE_BANK, SAMPLE_LEDGER } from "./samples";

type Side = { table: Table; map: SideMap };
type View = "matched" | "mismatched" | "suggested" | "onlyA" | "onlyB";

const toSide = (table: Table): Side => ({ table, map: guessSide(table.headers) });
const amountText = (n: number | null) => (n === null ? "" : n.toFixed(2));
const lineCells = (l: Line) => [String(l.row), l.reference, l.date ?? "", amountText(l.amount)];
const pairCells = (p: Pair) => [...lineCells(p.a), ...lineCells(p.b), p.difference ? p.difference.toFixed(2) : "0.00", p.note];
const PAIR_HEADERS = ["Source row", "Source reference", "Source date", "Source amount", "Target row", "Target reference", "Target date", "Target amount", "Difference", "Note"];
const LINE_HEADERS = ["Row", "Reference", "Date", "Amount"];

function SideCard({ label, hint, side, onFile, onMap, busy }: { label: string; hint: string; side: Side | null; onFile: (file: File) => void; onMap: (map: SideMap) => void; busy: boolean }) {
  const select = (name: keyof SideMap, text: string, optional?: boolean) => (
    <Field label={text}>
      <select
        className="input input-sm"
        aria-label={`${label}: ${text}`}
        value={side?.map[name] ?? ""}
        onChange={(e) => side && onMap({ ...side.map, [name]: e.target.value === "" ? null : Number(e.target.value) })}
      >
        {optional ? <option value="">Not used</option> : null}
        {side?.table.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
      </select>
    </Field>
  );
  return (
    <section className="space-y-3" aria-label={label}>
      <h2 className="text-base font-semibold">{label}</h2>
      <Dropzone accept={ACCEPT_TABLES} onFile={onFile} busy={busy} title={`Drop the ${label.toLowerCase()} file`} hint={hint} fileName={side ? `${side.table.name} (${fileSize(side.table.size)}, ${side.table.rows.length.toLocaleString("en-ZA")} rows)` : undefined} />
      {side ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {select("reference", "Reference column")}
            {select("amount", "Amount column")}
            {select("date", "Date column", true)}
          </div>
          <DataPreview headers={side.table.headers} rows={side.table.rows} limit={5} caption={`${label} preview`} />
        </>
      ) : null}
    </section>
  );
}

export default function ReconcileStudio() {
  const { plan, backend, user } = useSession();
  const [a, setA] = useState<Side | null>(null);
  const [b, setB] = useState<Side | null>(null);
  const [tolerance, setTolerance] = useState(0);
  const [dateWindow, setDateWindow] = useState(3);
  const [suggestByAmount, setSuggestByAmount] = useState(true);
  const [view, setView] = useState<View>("mismatched");
  const [busy, setBusy] = useState<"a" | "b" | null>(null);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const handed = takeHandoff();
    if (handed) setA(toSide(handed));
  }, []);

  const read = useCallback(async (file: File, which: "a" | "b") => {
    setBusy(which);
    setError("");
    try {
      const side = toSide(await readTable(file));
      (which === "a" ? setA : setB)(side);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file could not be read.");
    } finally {
      setBusy(null);
    }
  }, []);

  const loadSample = () => {
    setError("");
    setA(toSide(SAMPLE_BANK));
    setB(toSide(SAMPLE_LEDGER));
  };

  const limit = backend ? plan.limits.rowsPerRun : Number.MAX_SAFE_INTEGER;
  const advanced = !backend || plan.features.includes("advancedTools");

  const result = useMemo(() => {
    if (!a || !b) return null;
    const basicMap = (map: SideMap) => (advanced ? map : { ...map, date: null });
    return matchTransactions(a.table.rows.slice(0, limit), b.table.rows.slice(0, limit), {
      a: basicMap(a.map),
      b: basicMap(b.map),
      tolerance: advanced ? tolerance : 0,
      dateWindow: advanced ? dateWindow : Number.MAX_SAFE_INTEGER,
      suggestByAmount: advanced && suggestByAmount,
    });
  }, [a, b, advanced, limit, tolerance, dateWindow, suggestByAmount]);

  const truncated = Boolean(a && b && (a.table.rows.length > limit || b.table.rows.length > limit));

  const rowsFor = (key: View): string[][] => {
    if (!result) return [];
    if (key === "onlyA") return result.onlyA.map(lineCells);
    if (key === "onlyB") return result.onlyB.map(lineCells);
    return result[key].map(pairCells);
  };

  const exportExcel = async () => {
    if (!result || !a || !b) return;
    setExporting(true);
    try {
      const t = result.totals;
      const bytes = await toXlsx([
        {
          name: "Summary",
          headers: ["Measure", "Value"],
          rows: [
            ["Source file", a.table.name],
            ["Target file", b.table.name],
            ["Matched", String(result.matched.length)],
            ["Differences", String(result.mismatched.length)],
            ["Pairs to review", String(result.suggested.length)],
            ["Only in source", String(result.onlyA.length)],
            ["Only in target", String(result.onlyB.length)],
            ["Repeated references", String(result.duplicateReferences)],
            ["Source total", t.a.toFixed(2)],
            ["Target total", t.b.toFixed(2)],
            ["Difference", t.difference.toFixed(2)],
            ["Amount tolerance", String(advanced ? tolerance : 0)],
            ["Date window (days)", advanced ? String(dateWindow) : "Not checked"],
          ],
        },
        { name: "Differences", headers: PAIR_HEADERS, rows: rowsFor("mismatched") },
        { name: "Only in source", headers: LINE_HEADERS, rows: rowsFor("onlyA") },
        { name: "Only in target", headers: LINE_HEADERS, rows: rowsFor("onlyB") },
        { name: "To review", headers: PAIR_HEADERS, rows: rowsFor("suggested") },
        { name: "Matched", headers: PAIR_HEADERS, rows: rowsFor("matched") },
      ]);
      download(bytes, "reconciliation-report.xlsx", XLSX_MIME);
    } finally {
      setExporting(false);
    }
  };

  const exceptions = result ? result.mismatched.length + result.onlyA.length + result.onlyB.length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-3">Files are matched on your device. The first worksheet of each file is used.</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadSample}>Try sample statement and ledger</button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="grid gap-6 xl:grid-cols-2">
        <SideCard label="Source" hint="For example the bank statement. CSV or Excel." side={a} onFile={(f) => void read(f, "a")} onMap={(map) => setA((s) => s && { ...s, map })} busy={busy === "a"} />
        <SideCard label="Target" hint="For example the ledger or your sales register." side={b} onFile={(f) => void read(f, "b")} onMap={(map) => setB((s) => s && { ...s, map })} busy={busy === "b"} />
      </div>

      <section className="card card-pad" aria-labelledby="matching-heading">
        <h2 id="matching-heading" className="text-base font-semibold">Matching rules</h2>
        {advanced ? (
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <Field label="Amount tolerance" help="Differences up to this amount still match.">
              <input type="number" min={0} step="0.01" className="input input-sm" aria-label="Amount tolerance" value={tolerance} onChange={(e) => setTolerance(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
            <Field label="Date window (days)" help="Used when both files have a date column.">
              <input type="number" min={0} max={365} className="input input-sm" aria-label="Date window in days" value={dateWindow} onChange={(e) => setDateWindow(Math.max(0, Math.min(365, Number(e.target.value) || 0)))} />
            </Field>
            <label className="flex items-start gap-2 pt-6 text-sm">
              <input type="checkbox" className="mt-1" checked={suggestByAmount} onChange={(e) => setSuggestByAmount(e.target.checked)} />
              <span>Suggest matches with the same amount and date when references differ</span>
            </label>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-ink-2">Basic reconciliation matches the same reference and exact amount. Spacing, punctuation and letter case are ignored.</p>
            <Notice tone="info" title="Tolerance, date windows and matching without a shared reference are part of the Business plan" action={<Link to={user ? "/app/subscription" : "/pricing"} className="btn btn-secondary btn-sm"><Lock className="h-3.5 w-3.5" aria-hidden="true" />See plans</Link>} />
          </div>
        )}
      </section>

      {result && a && b ? (
        <section className="space-y-4" aria-labelledby="results-heading">
          <h2 id="results-heading" className="text-lg font-semibold">Results</h2>
          {truncated ? (
            <Notice tone="warning" title={`Only the first ${plan.limits.rowsPerRun.toLocaleString("en-ZA")} rows of each file were matched`} action={<Link to={user ? "/app/subscription" : "/pricing"} className="btn btn-secondary btn-sm">Compare plans</Link>}>
              Exceptions beyond this point are not shown. Upgrade or split the file.
            </Notice>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Matched" value={result.matched.length.toLocaleString("en-ZA")} tone="green" hint={money(result.totals.matched)} />
            <Stat label="Exceptions" value={exceptions.toLocaleString("en-ZA")} tone={exceptions ? "red" : "green"} hint={`${result.mismatched.length} differences, ${result.onlyA.length + result.onlyB.length} missing`} />
            <Stat label="Source less target" value={money(result.totals.difference)} tone={result.totals.difference ? "amber" : "green"} hint={`${money(result.totals.a)} vs ${money(result.totals.b)}`} />
            <Stat label="Repeated references" value={result.duplicateReferences.toLocaleString("en-ZA")} hint="Review before posting" />
          </div>
          <Tabs
            label="Reconciliation results"
            value={view}
            onChange={setView}
            tabs={[
              { key: "mismatched", label: "Differences", count: result.mismatched.length },
              { key: "onlyA", label: "Only in source", count: result.onlyA.length },
              { key: "onlyB", label: "Only in target", count: result.onlyB.length },
              { key: "suggested", label: "To review", count: result.suggested.length },
              { key: "matched", label: "Matched", count: result.matched.length },
            ]}
          />
          {rowsFor(view).length ? (
            <DataPreview headers={view === "onlyA" || view === "onlyB" ? LINE_HEADERS : PAIR_HEADERS} rows={rowsFor(view)} limit={100} />
          ) : (
            <p className="card card-pad text-sm text-ink-3">Nothing in this list.</p>
          )}
          <div className="flex flex-wrap items-start gap-3">
            <button type="button" className="btn btn-primary" onClick={exportExcel} disabled={exporting}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting ? "Building workbook" : "Download Excel report"}
            </button>
            <SaveRun
              note="Stores file names, counts, totals and up to 200 exception references and amounts. The files stay on your device."
              key={`${a.table.name}-${b.table.name}-${result.matched.length}-${exceptions}`}
              payload={() => ({
                tool: "reconciliation",
                name: `${a.table.name} vs ${b.table.name}`.slice(0, 160),
                file: { name: a.table.name, size: a.table.size, kind: a.table.kind, rows: Math.min(a.table.rows.length, limit), columns: a.table.headers.length },
                targetFile: { name: b.table.name, size: b.table.size, kind: b.table.kind, rows: Math.min(b.table.rows.length, limit), columns: b.table.headers.length },
                reconciliation: {
                  keyField: a.table.headers[a.map.reference] ?? "",
                  matched: result.matched.length,
                  mismatched: result.mismatched.length,
                  missingInTarget: result.onlyA.length,
                  missingInSource: result.onlyB.length,
                  duplicates: result.duplicateReferences,
                },
                summary: {
                  sourceFile: a.table.name,
                  targetFile: b.table.name,
                  matched: result.matched.length,
                  differences: result.mismatched.length,
                  suggested: result.suggested.length,
                  onlyInSource: result.onlyA.length,
                  onlyInTarget: result.onlyB.length,
                  repeatedReferences: result.duplicateReferences,
                  totals: result.totals,
                  tolerance: advanced ? tolerance : 0,
                  dateWindow: advanced ? dateWindow : null,
                  exceptions: [
                    ...result.mismatched.map((p) => ({ type: "Difference", reference: p.a.reference.slice(0, 60), source: p.a.amount, target: p.b.amount, note: p.note })),
                    ...result.onlyA.map((l) => ({ type: "Only in source", reference: l.reference.slice(0, 60), source: l.amount, target: null, note: l.date ?? "" })),
                    ...result.onlyB.map((l) => ({ type: "Only in target", reference: l.reference.slice(0, 60), source: null, target: l.amount, note: l.date ?? "" })),
                  ].slice(0, 200),
                },
              })}
            />
          </div>
        </section>
      ) : (
        <p className="text-sm text-ink-3">Add both files to see matches and exceptions.</p>
      )}
    </div>
  );
}
