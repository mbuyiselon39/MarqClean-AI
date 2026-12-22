/** The original lead list cleaner: names, companies, industries, emails and phones. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import Papa from "papaparse";
import {
  cleanDataset, createDownloadName, isBlankRawRow, parseCsvFile, parseExcelFile, SAMPLE_ROWS, type CleanResult,
} from "../../legacy/lead-cleaner";
import { createExcelWorkbook } from "../../legacy/converters";
import { download, MAX_FILE_BYTES, XLSX_MIME } from "../../lib/files";
import { takeHandoffFile } from "../../lib/handoff";
import { DataPreview, Dropzone, Notice, Stat } from "../../ui/kit";

/** Optional steps chosen in the smart file check. */
function applyActions(cleaned: CleanResult, actions: string[]): CleanResult {
  let next = cleaned;
  if (actions.includes("trim")) {
    next = { ...next, rows: next.rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v.trim()]))) };
  }
  if (actions.includes("group-reference")) {
    const reference = next.headers.find((h) => /reference|transaction|account|client|customer/i.test(h));
    if (reference) next = { ...next, rows: [...next.rows].sort((a, b) => String(a[reference] ?? "").localeCompare(String(b[reference] ?? ""))) };
  }
  if (actions.includes("subtotals")) {
    const amount = next.headers.find((h) => /amount|value|total|debit|credit/i.test(h));
    if (amount) {
      const total = next.rows.reduce((sum, row) => {
        const value = Number(String(row[amount] ?? "").replace(/[^0-9.-]/g, ""));
        return Number.isFinite(value) ? sum + value : sum;
      }, 0);
      next = {
        ...next,
        rows: [...next.rows, Object.fromEntries(next.headers.map((h, i) => [h, i === 0 ? "Pipeline subtotal" : h === amount ? total.toFixed(2) : ""]))],
      };
    }
  }
  return next;
}

export default function LeadCleaner() {
  const [result, setResult] = useState<CleanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);

  const excel = (data: CleanResult) => download(createExcelWorkbook(data.rows, data.headers), createDownloadName(data.fileName, "xlsx"), XLSX_MIME);

  const handle = useCallback(async (file: File, actions: string[] = []) => {
    setError("");
    setBusy(true);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!["csv", "xlsx", "xls"].includes(extension)) throw new Error("Unsupported file type. Upload a CSV or Excel file.");
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 100 MB. Try a smaller export or split the file first.");
      const raw = extension === "csv" ? await parseCsvFile(file) : await parseExcelFile(file);
      const usable = raw.filter((row) => !isBlankRawRow(row));
      if (!usable.length) throw new Error("The file did not contain readable rows. Try a CSV or Excel workbook with a header row.");
      const cleaned = applyActions(cleanDataset(usable, file.name), actions);
      setResult(cleaned);
      if (actions.includes("export-xlsx")) window.setTimeout(() => excel(cleaned), 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The file could not be cleaned.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const pending = takeHandoffFile();
    if (pending) void handle(pending.file, pending.actions);
  }, [handle]);

  return (
    <div className="space-y-4">
      <Dropzone
        accept=".csv,.xlsx,.xls"
        onFile={(file) => void handle(file)}
        busy={busy}
        title="Drop a lead list or contact export"
        hint="Cleans names, companies, industries, emails, phones and headers. Processed on your device, up to 100 MB."
        fileName={result?.fileName}
      >
        <button type="button" className="btn btn-secondary" onClick={() => { setError(""); setResult(cleanDataset(SAMPLE_ROWS, "sample-marketing-leads.csv")); }} disabled={busy}>
          Use sample leads
        </button>
      </Dropzone>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {result ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Rows cleaned" value={result.stats.cleanedRows.toLocaleString("en-ZA")} />
            <Stat label="Fixes applied" value={(result.stats.fieldRepairs + result.stats.headerFixes).toLocaleString("en-ZA")} tone="green" />
            <Stat label="Industries added" value={result.stats.industriesAdded.toLocaleString("en-ZA")} tone="blue" />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={() => excel(result)}><Download className="h-4 w-4" aria-hidden="true" />Download clean Excel</button>
            <button type="button" className="btn btn-secondary" onClick={() => download(Papa.unparse(result.rows, { columns: result.headers }), createDownloadName(result.fileName, "csv"), "text/csv;charset=utf-8")}>
              <Download className="h-4 w-4" aria-hidden="true" />Download clean CSV
            </button>
          </div>
          <DataPreview headers={result.headers} rows={result.rows.map((row) => result.headers.map((h) => row[h] ?? ""))} limit={20} caption="Cleaned lead preview" />
          <p className="text-xs text-ink-3">Source headers detected: {result.originalHeaders.join(", ") || "none"}.</p>
        </>
      ) : null}
    </div>
  );
}
