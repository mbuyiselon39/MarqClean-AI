/** Reading spreadsheets into tables and saving results, all in the browser. */

export type Table = { name: string; size: number; kind: "csv" | "xlsx"; headers: string[]; rows: string[][] };

export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const ACCEPT_TABLES = ".csv,.tsv,.txt,.xlsx,.xls";

export function download(content: BlobPart, fileName: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { fileSize } from "./format";
export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const baseName = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, "").trim() || "data";

const clean = (v: unknown) => String(v ?? "").replace(/\uFEFF/g, "").replace(/\u0000/g, "");

function excelValue(v: unknown) {
  if (v instanceof Date) {
    // Read the calendar date the spreadsheet shows, not the UTC instant.
    const d = new Date(v.getTime() + 3600_000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  if (typeof v === "number") return String(Number.isInteger(v) ? v : Number(v.toPrecision(15)));
  return clean(v);
}

async function readMatrix(file: File, extension: string): Promise<string[][]> {
  if (extension === "xlsx" || extension === "xls") {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) throw new Error("The workbook does not contain a readable worksheet.");
    return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: true }).map((row) => row.map(excelValue));
  }
  const [{ default: Papa }, { decodeDelimitedText }] = await Promise.all([import("papaparse"), import("../legacy/lead-cleaner")]);
  const text = decodeDelimitedText(new Uint8Array(await file.arrayBuffer()));
  // Keep the values as written so spacing and blank rows show up in the health check.
  return Papa.parse<string[]>(text, { delimiter: "", skipEmptyLines: false }).data.map((row) => row.map(clean));
}

export async function readTable(file: File): Promise<Table> {
  if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than the 100 MB browser limit. Split it first.");
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["csv", "tsv", "txt", "xlsx", "xls"].includes(extension)) throw new Error("Upload a CSV or Excel file.");
  const matrix = await readMatrix(file, extension);
  const blank = (row: string[]) => !row.some((v) => v.trim() !== "");
  while (matrix.length && blank(matrix[matrix.length - 1])) matrix.pop();
  const headerAt = matrix.findIndex((row) => !blank(row));
  if (headerAt < 0 || matrix.length - headerAt < 2) throw new Error("The file needs a header row and at least one row of data.");
  const body = matrix.slice(headerAt + 1);
  const width = matrix.slice(headerAt, headerAt + 200).reduce((max, r) => Math.max(max, r.length), 0);
  const headers = Array.from({ length: width }, (_, i) => (matrix[headerAt][i] ?? "").replace(/\s+/g, " ").trim() || `Column ${i + 1}`);
  return { name: file.name, size: file.size, kind: extension.startsWith("xls") ? "xlsx" : "csv", headers, rows: body.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")) };
}

/** CSV with formula-injection protection for spreadsheet programs. */
export function toCsv(headers: string[], rows: string[][]) {
  const escape = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) && !/^-?\d[\d.,\s]*$/.test(value) && !/^\+\d[\d\s()-]+$/.test(value) ? `'${value}` : value;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [headers, ...rows].map((r) => r.map(escape).join(",")).join("\r\n");
}

export async function toXlsx(sheets: { name: string; headers: string[]; rows: string[][] }[]) {
  const { buildXlsx, S } = await import("../../shared/xlsx");
  return buildXlsx(
    sheets.map((sheet) => ({
      name: sheet.name,
      widths: sheet.headers.map((h, i) => Math.min(48, Math.max(10, h.length + 2, ...sheet.rows.slice(0, 200).map((r) => (r[i] ?? "").length + 2)))),
      rows: [sheet.headers.map((h) => ({ v: h, s: S.header })), ...sheet.rows.map((r) => r.map((v) => cellValue(v)))],
      freeze: 1,
      filter: true,
    })),
  );
}

// Keep identifiers (leading zeros, long numbers) as text.
function cellValue(v: string) {
  return /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v) ? Number(v) : v;
}
