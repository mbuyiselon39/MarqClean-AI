/** Add totals with real formulas and number formats to a spreadsheet. */
import { useCallback, useState } from "react";
import { Download } from "lucide-react";
import { AGGREGATE_LABELS, buildStyledWorkbook, createConvertedFileName, detectColumnType, type AggregateChoice, type ColumnType } from "../../legacy/converters";
import { readFileMatrix } from "../../legacy/lead-cleaner";
import { download, MAX_FILE_BYTES, XLSX_MIME } from "../../lib/files";
import { Dropzone, Notice } from "../../ui/kit";

type Loaded = { name: string; matrix: string[][]; types: ColumnType[] };
const calculable = (type: ColumnType) => type === "numeric" || type === "currency" || type === "percent";

export default function Formulas() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [choices, setChoices] = useState<Record<number, AggregateChoice>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!["csv", "xlsx", "xls"].includes(extension)) throw new Error("Unsupported file type. Upload a CSV or Excel file.");
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 100 MB. Split the file first.");
      const matrix = await readFileMatrix(file);
      if (matrix.length < 2) throw new Error("Add a header row and at least one data row before generating formulas.");
      const types = matrix[0].map((_, c) => detectColumnType(matrix.slice(1).map((row) => row[c] ?? "")));
      setChoices(Object.fromEntries(types.map((type, c) => [c, calculable(type) ? "sum" : "none"])) as Record<number, AggregateChoice>);
      setLoaded({ name: file.name, matrix, types });
    } catch (e) {
      setLoaded(null);
      setError(e instanceof Error ? e.message : "The file could not be loaded.");
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <div className="space-y-4">
      <Dropzone accept=".csv,.xlsx,.xls" onFile={(f) => void load(f)} busy={busy} title="Drop a spreadsheet with a header row" hint="Numeric, currency, percentage and date columns are detected automatically." fileName={loaded?.name} />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {loaded ? (
        <>
          <div className="card divide-y divide-line">
            {loaded.matrix[0].map((header, c) => (
              <div key={c} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{header || `Column ${c + 1}`}</p>
                  <p className="text-2xs uppercase tracking-wider text-ink-3">{loaded.types[c]}</p>
                </div>
                <select
                  className="input input-sm !w-40"
                  aria-label={`Calculation for ${header || `column ${c + 1}`}`}
                  value={choices[c] ?? "none"}
                  disabled={!calculable(loaded.types[c])}
                  onChange={(e) => setChoices((prev) => ({ ...prev, [c]: e.target.value as AggregateChoice }))}
                >
                  {(["none", "sum", "average", "count", "min", "max"] as AggregateChoice[]).map((choice) => (
                    <option key={choice} value={choice}>{AGGREGATE_LABELS[choice]}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-primary" onClick={() => download(buildStyledWorkbook(loaded.matrix, { aggregates: choices, sheetName: "Formatted Data" }), createConvertedFileName(loaded.name, "xlsx"), XLSX_MIME)}>
            <Download className="h-4 w-4" aria-hidden="true" />Download formatted Excel
          </button>
          <p className="text-xs text-ink-3">Formulas, number formats, a frozen header row and filters are saved in the Excel file.</p>
        </>
      ) : null}
    </div>
  );
}
