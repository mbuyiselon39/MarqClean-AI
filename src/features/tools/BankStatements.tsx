/** Bank Ledger: turn a PDF or text statement into Excel, CSV or QIF. */
import { useCallback, useState } from "react";
import { Download } from "lucide-react";
import Papa from "papaparse";
import {
  bankTransactionsToMatrix, bankTransactionsToQif, buildStyledWorkbook, createConvertedFileName, extractBankTransactions, type BankTransaction,
} from "../../legacy/converters";
import { extractPdfTextInWorker } from "../../legacy/pdfWorkerClient";
import { download, MAX_FILE_BYTES, XLSX_MIME } from "../../lib/files";
import { DataPreview, Dropzone, Notice } from "../../ui/kit";

export default function BankStatements() {
  const [name, setName] = useState("");
  const [transactions, setTransactions] = useState<BankTransaction[] | null>(null);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!["pdf", "txt", "csv"].includes(extension)) throw new Error("Unsupported file type. Upload a PDF, TXT or CSV statement.");
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 100 MB. Try a smaller statement.");
      const text = extension === "pdf" ? await extractPdfTextInWorker(file) : await file.text();
      const found = extractBankTransactions(text);
      if (!found.length) throw new Error("No transactions were detected. Try a clearer statement, or paste the transaction text below.");
      setName(file.name);
      setTransactions(found);
    } catch (e) {
      setTransactions(null);
      setError(e instanceof Error ? e.message : "The statement could not be converted.");
    } finally {
      setBusy(false);
    }
  }, []);

  const convertPasted = () => {
    setError("");
    const found = extractBankTransactions(pasted);
    if (!found.length) {
      setTransactions(null);
      setError("No transactions were detected in the pasted text. Each line needs a date and an amount.");
      return;
    }
    setName((n) => n || "pasted-statement.txt");
    setTransactions(found);
  };

  const save = (format: "xlsx" | "csv" | "qif") => {
    if (!transactions) return;
    const base = name || "bank-statement";
    if (format === "xlsx") download(buildStyledWorkbook(bankTransactionsToMatrix(transactions), { sheetName: "Transactions" }), createConvertedFileName(base, "xlsx"), XLSX_MIME);
    else if (format === "csv") download(Papa.unparse(bankTransactionsToMatrix(transactions)), createConvertedFileName(base, "csv"), "text/csv;charset=utf-8");
    else download(bankTransactionsToQif(transactions), createConvertedFileName(base, "qif"), "application/qif");
  };

  return (
    <div className="space-y-4">
      <Dropzone accept=".pdf,.txt,.csv" onFile={(f) => void load(f)} busy={busy} title="Drop a bank statement" hint="Digital PDF, TXT or CSV. Scanned image-only PDFs need to be pasted as text below." fileName={name || undefined} />
      <div>
        <label className="field-label" htmlFor="statement-text">Or paste statement text</label>
        <textarea id="statement-text" className="input !min-h-24 font-mono !text-xs" placeholder="2026-06-03 Client payment 2,500.00 12,480.40" value={pasted} onChange={(e) => setPasted(e.target.value)} />
        <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={convertPasted} disabled={!pasted.trim()}>Convert pasted text</button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {transactions ? (
        <>
          <p className="text-sm font-semibold">{transactions.length.toLocaleString("en-ZA")} transactions extracted. Review them before using them for accounting.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={() => save("xlsx")}><Download className="h-4 w-4" aria-hidden="true" />Excel</button>
            <button type="button" className="btn btn-secondary" onClick={() => save("csv")}><Download className="h-4 w-4" aria-hidden="true" />CSV</button>
            <button type="button" className="btn btn-secondary" onClick={() => save("qif")}><Download className="h-4 w-4" aria-hidden="true" />QIF</button>
          </div>
          <DataPreview headers={["Date", "Description", "Amount", "Balance"]} rows={transactions.map((t) => [t.date, t.description, t.amount, t.balance])} limit={30} caption="Transaction preview" />
        </>
      ) : null}
    </div>
  );
}
