/** Deterministic, previewable cleaning operations on a table of strings. */
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { parseAmount, parseDate } from "./values";

export type CaseRule = "title" | "upper" | "lower";
export type FormatRule = "date" | "number" | "phone" | "email";

export type CleanOptions = {
  trim: boolean;
  removeEmptyRows: boolean;
  removeDuplicates: boolean;
  /** Column indexes used to detect duplicates; empty means the whole row. */
  duplicateKeys: number[];
  cases: Record<number, CaseRule>;
  formats: Record<number, FormatRule>;
  fill: Record<number, string>;
};

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = { trim: true, removeEmptyRows: true, removeDuplicates: true, duplicateKeys: [], cases: {}, formats: {}, fill: {} };

export type CleanOutcome = {
  headers: string[];
  rows: string[][];
  changedCells: number;
  removedDuplicates: number;
  removedEmpty: number;
  unparsed: number;
};

const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s\-'(/])(\p{L})/gu, (_m, lead: string, ch: string) => lead + ch.toUpperCase());

function format(value: string, rule: FormatRule): string | null {
  switch (rule) {
    case "date":
      return parseDate(value);
    case "number": {
      const n = parseAmount(value);
      return n === null ? null : n.toFixed(2);
    }
    case "phone": {
      const phone = parsePhoneNumberFromString(value, "ZA");
      return phone?.isValid() ? phone.formatInternational() : null;
    }
    case "email": {
      const e = value.toLowerCase().replace(/\s+/g, "");
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
    }
  }
}

export function cleanTable(headers: string[], input: string[][], options: CleanOptions): CleanOutcome {
  const width = headers.length;
  let changedCells = 0;
  let removedEmpty = 0;
  let removedDuplicates = 0;
  let unparsed = 0;
  const rows: string[][] = [];
  const seen = new Set<string>();
  for (const source of input) {
    if (options.removeEmptyRows && !source.some((v) => (v ?? "").trim())) { removedEmpty++; continue; }
    const row = Array.from({ length: width }, (_, i) => source[i] ?? "");
    for (let c = 0; c < width; c++) {
      const before = row[c];
      let value = options.trim ? before.trim().replace(/\s{2,}/g, " ") : before;
      if (value && options.formats[c]) {
        const next = format(value.trim(), options.formats[c]);
        if (next === null) unparsed++;
        else value = next;
      }
      if (value && options.cases[c]) value = options.cases[c] === "upper" ? value.toUpperCase() : options.cases[c] === "lower" ? value.toLowerCase() : titleCase(value);
      if (!value.trim() && options.fill[c]) value = options.fill[c];
      if (value !== before) changedCells++;
      row[c] = value;
    }
    if (options.removeDuplicates) {
      const keys = options.duplicateKeys.length ? options.duplicateKeys : row.map((_, i) => i);
      const parts = keys.map((i) => row[i].trim().toLowerCase());
      // Rows with a blank key are never treated as duplicates of each other.
      if (parts.every((p) => p !== "") || !options.duplicateKeys.length) {
        const key = JSON.stringify(parts);
        if (seen.has(key)) { removedDuplicates++; continue; }
        seen.add(key);
      }
    }
    rows.push(row);
  }
  return { headers, rows, changedCells, removedDuplicates, removedEmpty, unparsed };
}
