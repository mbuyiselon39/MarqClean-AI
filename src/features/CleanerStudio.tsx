/** Clean a CSV or Excel table: health check, rules, preview, download and save. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Lock, Wand2 } from "lucide-react";
import { cleanTable, DEFAULT_CLEAN_OPTIONS, type CaseRule, type CleanOptions, type FormatRule } from "../../shared/cleaning";
import { profileTable } from "../../shared/quality";
import { ACCEPT_TABLES, baseName, download, fileSize, readTable, toCsv, toXlsx, XLSX_MIME, type Table } from "../lib/files";
import { plural } from "../lib/format";
import { takeHandoff } from "../lib/handoff";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import { DataPreview, Dropzone, Notice, Stat, Tabs } from "../ui/kit";
import HealthReport from "./HealthReport";
import SaveRun from "./SaveRun";
import { SAMPLE_CUSTOMERS } from "./samples";

const FORMAT_LABELS: Record<FormatRule, string> = { date: "Date (YYYY-MM-DD)", number: "Number (1234.50)", phone: "Phone (international)", email: "Email (lower case)" };
const CASE_LABELS: Record<CaseRule, string> = { title: "Title Case", upper: "UPPER CASE", lower: "lower case" };

export default function CleanerStudio() {
  const { plan, backend, user } = useSession();
  const [table, setTable] = useState<Table | null>(null);
  const [options, setOptions] = useState<CleanOptions>(DEFAULT_CLEAN_OPTIONS);
  const [view, setView] = useState<"cleaned" | "original" | "health">("cleaned");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback((next: Table) => {
    setTable(next);
    setOptions(DEFAULT_CLEAN_OPTIONS);
    setView("cleaned");
    setError("");
  }, []);

  useEffect(() => {
    const handed = takeHandoff();
    if (handed) load(handed);
  }, [load]);

  const onFile = useCallback(
    async (file: File) => {
      setBusy(true);
      setError("");
      try {
        load(await readTable(file));
      } catch (e) {
        setError(e instanceof Error ? e.message : "That file could not be read.");
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  // Limits follow the plan when accounts are available on this deployment.
  const limit = backend ? plan.limits.rowsPerRun : Number.MAX_SAFE_INTEGER;
  const advanced = !backend || plan.features.includes("advancedTools");
  const rows = useMemo(() => (table ? table.rows.slice(0, limit) : []), [table, limit]);
  const profile = useMemo(() => (table ? profileTable(table.headers, rows) : null), [table, rows]);
  const effective = useMemo<CleanOptions>(() => (advanced ? options : { ...options, duplicateKeys: [], cases: {}, formats: {}, fill: {} }), [advanced, options]);
  const outcome = useMemo(() => (table ? cleanTable(table.headers, rows, effective) : null), [table, rows, effective]);

  const setColumn = <K extends "cases" | "formats" | "fill">(key: K, column: number, value: string) =>
    setOptions((current) => {
      const next = { ...current[key] } as Record<number, string>;
      if (value) next[column] = value;
      else delete next[column];
      return { ...current, [key]: next };
    });

  const suggest = () => {
    if (!profile) return;
    const formats: Record<number, FormatRule> = {};
    const cases: Record<number, CaseRule> = {};
    profile.fields.forEach((field, i) => {
      if (field.type === "date" || field.type === "number" || field.type === "email" || field.type === "phone") formats[i] = field.type;
      else if (/name|city|town|suburb/i.test(field.name)) cases[i] = "title";
    });
    setOptions((current) => ({ ...current, formats, cases }));
  };

  const fileName = table ? `${baseName(table.name)}-cleaned` : "cleaned";

  const downloadExcel = async () => {
    if (!outcome || !table) return;
    setExporting(true);
    try {
      const bytes = await toXlsx([
        { name: "Cleaned data", headers: outcome.headers, rows: outcome.rows },
        {
          name: "Summary",
          headers: ["Measure", "Value"],
          rows: [
            ["Source file", table.name],
            ["Rows read", String(rows.length)],
            ["Rows after cleaning", String(outcome.rows.length)],
            ["Cells changed", String(outcome.changedCells)],
            ["Duplicate rows removed", String(outcome.removedDuplicates)],
            ["Empty rows removed", String(outcome.removedEmpty)],
            ["Values left unchanged because they could not be read", String(outcome.unparsed)],
          ],
        },
      ]);
      download(bytes, `${fileName}.xlsx`, XLSX_MIME);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone
        accept={ACCEPT_TABLES}
        onFile={onFile}
        busy={busy}
        title="Drop a CSV or Excel file to clean"
        hint="Processed on your device. The first worksheet and header row are used. Files up to 100 MB."
        fileName={table ? `${table.name} (${fileSize(table.size)})` : undefined}
      >
        <button type="button" className="btn btn-secondary" onClick={() => load(SAMPLE_CUSTOMERS)}>Try sample data</button>
      </Dropzone>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {table && outcome && profile ? (
        <>
          {table.rows.length > rows.length ? (
            <Notice tone="warning" title={`Processing the first ${rows.length.toLocaleString("en-ZA")} of ${table.rows.length.toLocaleString("en-ZA")} rows`} action={<Link to={user ? "/app/subscription" : "/pricing"} className="btn btn-secondary btn-sm">Compare plans</Link>}>
              The {plan.name} plan cleans up to {plan.limits.rowsPerRun.toLocaleString("en-ZA")} rows per run.
            </Notice>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Rows in" value={rows.length.toLocaleString("en-ZA")} />
            <Stat label="Rows out" value={outcome.rows.length.toLocaleString("en-ZA")} tone="blue" />
            <Stat label="Cells changed" value={outcome.changedCells.toLocaleString("en-ZA")} tone="green" />
            <Stat label="Duplicates removed" value={outcome.removedDuplicates.toLocaleString("en-ZA")} />
            <Stat label="Quality score" value={`${profile.score}/100`} hint={profile.grade} />
          </div>

          <section className="card card-pad space-y-4" aria-labelledby="rules-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rules-heading" className="text-base font-semibold">Cleaning rules</h2>
              {advanced ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={suggest}>
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Apply suggested column rules
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {([
                ["trim", "Trim extra spaces"],
                ["removeEmptyRows", "Remove empty rows"],
                ["removeDuplicates", "Remove duplicate rows"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input type="checkbox" checked={options[key]} onChange={(e) => setOptions((o) => ({ ...o, [key]: e.target.checked }))} />
                  {label}
                </label>
              ))}
            </div>
            {advanced ? (
              <details className="rounded-md border border-line">
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Column rules: formats, letter case, blank values and duplicate keys</summary>
                <div className="table-wrap border-t border-line">
                  <table className="table">
                    <thead>
                      <tr><th scope="col">Column</th><th scope="col">Format</th><th scope="col">Letter case</th><th scope="col">Fill blanks with</th><th scope="col">Duplicate key</th></tr>
                    </thead>
                    <tbody>
                      {table.headers.map((header, i) => (
                        <tr key={i}>
                          <th scope="row" className="!normal-case !text-sm !font-medium !tracking-normal !text-ink">{header}</th>
                          <td>
                            <select className="input input-sm min-w-40" aria-label={`Format for ${header}`} value={options.formats[i] ?? ""} onChange={(e) => setColumn("formats", i, e.target.value)}>
                              <option value="">Keep as is</option>
                              {Object.entries(FORMAT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                          </td>
                          <td>
                            <select className="input input-sm min-w-28" aria-label={`Letter case for ${header}`} value={options.cases[i] ?? ""} onChange={(e) => setColumn("cases", i, e.target.value)}>
                              <option value="">Keep</option>
                              {Object.entries(CASE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                          </td>
                          <td><input className="input input-sm min-w-28" aria-label={`Value for blank ${header}`} value={options.fill[i] ?? ""} onChange={(e) => setColumn("fill", i, e.target.value)} placeholder="Leave blank" /></td>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              aria-label={`Use ${header} to find duplicates`}
                              checked={options.duplicateKeys.includes(i)}
                              onChange={(e) => setOptions((o) => ({ ...o, duplicateKeys: e.target.checked ? [...o.duplicateKeys, i] : o.duplicateKeys.filter((k) => k !== i) }))}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="border-t border-line px-3 py-2 text-xs text-ink-3">With no duplicate key selected, rows are duplicates only when every column matches.</p>
              </details>
            ) : (
              <Notice tone="info" title="Column rules are part of the Business plan" action={<Link to={user ? "/app/subscription" : "/pricing"} className="btn btn-secondary btn-sm"><Lock className="h-3.5 w-3.5" aria-hidden="true" />See plans</Link>}>
                Standardise dates, numbers, phone numbers and emails per column, fill blanks and match duplicates on chosen columns.
              </Notice>
            )}
            {outcome.unparsed ? (
              <Notice tone="warning">{plural(outcome.unparsed, "value")} could not be converted and {outcome.unparsed === 1 ? "was" : "were"} left unchanged. Check them before importing the file.</Notice>
            ) : null}
          </section>

          <div className="space-y-3">
            <Tabs
              label="Preview"
              value={view}
              onChange={setView}
              tabs={[
                { key: "cleaned", label: "Cleaned preview", count: outcome.rows.length },
                { key: "original", label: "Original", count: rows.length },
                { key: "health", label: "Health check" },
              ]}
            />
            {view === "cleaned" ? <DataPreview headers={outcome.headers} rows={outcome.rows} limit={50} caption="Cleaned data preview" /> : null}
            {view === "original" ? <DataPreview headers={table.headers} rows={rows} limit={50} caption="Original data preview" /> : null}
            {view === "health" ? <HealthReport profile={profile} /> : null}
          </div>

          <div className="flex flex-wrap items-start gap-3">
            <button type="button" className="btn btn-primary" onClick={() => download(toCsv(outcome.headers, outcome.rows), `${fileName}.csv`, "text/csv;charset=utf-8")}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download CSV
            </button>
            <button type="button" className="btn btn-secondary" onClick={downloadExcel} disabled={exporting}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting ? "Building workbook" : "Download Excel"}
            </button>
            <SaveRun
              key={`${table.name}-${outcome.rows.length}-${outcome.changedCells}`}
              payload={() => ({
                tool: "cleaning",
                name: `Cleaned ${table.name}`.slice(0, 160),
                file: { name: table.name, size: table.size, kind: table.kind, rows: rows.length, columns: table.headers.length },
                summary: {
                  rowsIn: rows.length,
                  rowsOut: outcome.rows.length,
                  changedCells: outcome.changedCells,
                  removedDuplicates: outcome.removedDuplicates,
                  removedEmpty: outcome.removedEmpty,
                  unparsed: outcome.unparsed,
                  score: profile.score,
                  grade: profile.grade,
                  missingValues: profile.missingCells,
                  duplicateRows: profile.duplicateRows,
                  typeInconsistencies: profile.inconsistentValues,
                  columns: profile.fields.slice(0, 200).map((f) => ({ name: f.name, type: f.type, missing: f.missing, inconsistent: f.inconsistent })),
                },
              })}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
