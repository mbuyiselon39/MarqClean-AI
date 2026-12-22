/** Data health profile: size, duplicates, gaps, type consistency and a score. */
import { parseAmount, parseDate } from "./values";

export type ColumnType = "number" | "date" | "email" | "phone" | "text" | "empty";

export type ColumnProfile = {
  name: string;
  type: ColumnType;
  missing: number;
  inconsistent: number;
  unique: number;
  examples: string[];
};

export type Profile = {
  rows: number;
  columns: number;
  duplicateRows: number;
  emptyRows: number;
  missingCells: number;
  inconsistentValues: number;
  untrimmedValues: number;
  score: number;
  grade: "Good" | "Needs attention" | "Poor";
  summary: string[];
  fields: ColumnProfile[];
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{7,18}$/;

function classify(value: string): Exclude<ColumnType, "empty"> {
  if (EMAIL.test(value)) return "email";
  if (parseDate(value)) return "date";
  if (/^\+|^0\d[\d\s().-]{6,}$/.test(value) && PHONE.test(value) && value.replace(/\D/g, "").length >= 9) return "phone";
  if (parseAmount(value) !== null) return "number";
  return "text";
}

export function profileTable(headers: string[], rows: string[][]): Profile {
  const width = headers.length;
  const dataRows = rows.filter((r) => r.some((v) => v.trim() !== ""));
  const emptyRows = rows.length - dataRows.length;
  const seen = new Set<string>();
  let duplicateRows = 0;
  for (const row of dataRows) {
    const key = JSON.stringify(Array.from({ length: width }, (_, i) => (row[i] ?? "").trim().toLowerCase()));
    if (seen.has(key)) duplicateRows++;
    else seen.add(key);
  }
  let untrimmed = 0;
  const fields: ColumnProfile[] = headers.map((name, c) => {
    const counts = new Map<ColumnType, number>();
    const typed: ColumnType[] = [];
    const values = new Set<string>();
    let missing = 0;
    for (const row of dataRows) {
      const raw = row[c] ?? "";
      if (raw !== raw.trim() || /\s{2,}/.test(raw)) untrimmed++;
      const value = raw.trim();
      if (!value || /^(n\/a|na|null|none|-)$/i.test(value)) { missing++; continue; }
      values.add(value.toLowerCase());
      const type = classify(value);
      typed.push(type);
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    let type: ColumnType = "empty";
    for (const [t, n] of counts) if (type === "empty" || n > (counts.get(type) ?? 0)) type = t;
    // A column that is mostly one type has inconsistencies where others appear.
    const dominant = (counts.get(type) ?? 0) / Math.max(1, typed.length);
    const inconsistent = type !== "text" && type !== "empty" && dominant >= 0.6 ? typed.filter((t) => t !== type).length : 0;
    const examples = [...values].slice(0, 3);
    return { name: name || `Column ${c + 1}`, type, missing, inconsistent, unique: values.size, examples };
  });
  const cells = Math.max(1, dataRows.length * width);
  const missingCells = fields.reduce((s, f) => s + f.missing, 0);
  const inconsistentValues = fields.reduce((s, f) => s + f.inconsistent, 0);
  const penalty =
    (missingCells / cells) * 60 +
    (duplicateRows / Math.max(1, dataRows.length)) * 80 +
    (inconsistentValues / cells) * 150 +
    (untrimmed / cells) * 30 +
    (emptyRows ? 3 : 0);
  const score = dataRows.length ? Math.max(0, Math.round(100 - Math.min(100, penalty))) : 0;
  const summary: string[] = [];
  if (!dataRows.length) summary.push("No data rows were found.");
  if (duplicateRows) summary.push(`${duplicateRows} duplicate ${duplicateRows === 1 ? "row" : "rows"} can be removed.`);
  if (missingCells) summary.push(`${missingCells} missing ${missingCells === 1 ? "value" : "values"}, mostly in ${[...fields].sort((a, b) => b.missing - a.missing)[0].name}.`);
  if (inconsistentValues) summary.push(`${inconsistentValues} values do not match the type of their column.`);
  if (untrimmed) summary.push(`${untrimmed} values have stray spaces.`);
  if (emptyRows) summary.push(`${emptyRows} empty rows.`);
  if (!summary.length) summary.push("No obvious problems found. Review the column types before relying on it.");
  return {
    rows: dataRows.length, columns: width, duplicateRows, emptyRows, missingCells, inconsistentValues, untrimmedValues: untrimmed,
    score, grade: score >= 85 ? "Good" : score >= 60 ? "Needs attention" : "Poor", summary, fields,
  };
}
