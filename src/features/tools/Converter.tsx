/** Split delimited text into columns, or turn a workbook back into text. */
import { useCallback, useMemo, useState } from "react";
import { Download } from "lucide-react";
import {
  buildStyledWorkbook, createConvertedFileName, DEFAULT_WIZARD_SETTINGS, getActiveDelimiterChars, matrixToDelimitedText, parseWithWizardSettings,
  type DelimiterOption, type TextQualifier, type WizardSettings,
} from "../../legacy/converters";
import { decodeDelimitedText, readWorkbookMatrix } from "../../legacy/lead-cleaner";
import { download, MAX_FILE_BYTES, XLSX_MIME } from "../../lib/files";
import { DataPreview, Dropzone, Notice } from "../../ui/kit";

type Source = { name: string; text: string } | { name: string; matrix: string[][] };

export default function Converter() {
  const [source, setSource] = useState<Source | null>(null);
  const [settings, setSettings] = useState<WizardSettings>(DEFAULT_WIZARD_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!["csv", "tsv", "txt", "xlsx"].includes(extension)) throw new Error("Unsupported file type. Upload a CSV, TXT or XLSX file.");
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 100 MB. Split the file first.");
      if (extension === "xlsx") setSource({ name: file.name, matrix: await readWorkbookMatrix(file) });
      else setSource({ name: file.name, text: decodeDelimitedText(new Uint8Array(await file.arrayBuffer())) });
    } catch (e) {
      setSource(null);
      setError(e instanceof Error ? e.message : "The file could not be loaded.");
    } finally {
      setBusy(false);
    }
  }, []);

  const matrix = useMemo(() => (!source ? [] : "matrix" in source ? source.matrix : parseWithWizardSettings(source.text, settings)), [source, settings]);
  const width = matrix.reduce((max, row) => Math.max(max, row.length), 0);
  const fromExcel = Boolean(source && "matrix" in source);

  const toggle = (option: DelimiterOption) => setSettings((s) => ({ ...s, delimiters: { ...s.delimiters, [option]: !s.delimiters[option] } }));

  return (
    <div className="space-y-4">
      <Dropzone accept=".csv,.tsv,.txt,.xlsx" onFile={(f) => void load(f)} busy={busy} title="Drop a CSV, TXT or Excel file" hint="Text files are split into columns. Excel files are converted back to delimited text." fileName={source?.name} />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {source ? (
        <>
          <fieldset className="card card-pad">
            <legend className="sr-only">Delimiter settings</legend>
            <p className="text-sm font-semibold">{fromExcel ? "Output delimiter" : "Delimiters"}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
              {(["tab", "semicolon", "comma", "space", "other"] as DelimiterOption[]).map((option) => (
                <label key={option} className="flex items-center gap-2 capitalize">
                  <input type="checkbox" checked={settings.delimiters[option]} onChange={() => toggle(option)} />
                  {option}
                </label>
              ))}
              {settings.delimiters.other ? (
                <input className="input input-sm !w-16" maxLength={1} aria-label="Other delimiter character" value={settings.otherChar} onChange={(e) => setSettings((s) => ({ ...s, otherChar: e.target.value }))} />
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.treatConsecutiveAsOne} onChange={() => setSettings((s) => ({ ...s, treatConsecutiveAsOne: !s.treatConsecutiveAsOne }))} />
                Treat consecutive delimiters as one
              </label>
              <label className="flex items-center gap-2">
                Text qualifier
                <select className="input input-sm !w-24" value={settings.textQualifier} onChange={(e) => setSettings((s) => ({ ...s, textQualifier: e.target.value as TextQualifier }))}>
                  <option value={'"'}>"</option>
                  <option value="'">'</option>
                  <option value="">None</option>
                </select>
              </label>
            </div>
          </fieldset>
          <DataPreview headers={Array.from({ length: width }, (_, i) => `Column ${i + 1}`)} rows={matrix} limit={8} caption="Converted data preview" />
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={() => download(buildStyledWorkbook(matrix, { sheetName: "Converted Data" }), createConvertedFileName(source.name, "xlsx"), XLSX_MIME)}>
              <Download className="h-4 w-4" aria-hidden="true" />Download as Excel
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => download(matrixToDelimitedText(matrix, getActiveDelimiterChars(settings)[0] ?? ",", settings.textQualifier), createConvertedFileName(source.name, "csv"), "text/csv;charset=utf-8")}
            >
              <Download className="h-4 w-4" aria-hidden="true" />{fromExcel ? "Download as CSV or TXT" : "Download as normalised CSV"}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
