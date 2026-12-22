import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { TEMPLATES } from "../shared/templates";
import { buildTemplate } from "../server/templates";

describe("excel templates", () => {
  it.each(TEMPLATES)("$name opens with the listed sheets and formulas", (info) => {
    const bytes = buildTemplate(info.slug)!;
    const book = XLSX.read(bytes, { type: "array", cellFormula: true, sheetStubs: true });
    expect(book.SheetNames).toEqual(info.sheets);
    const formulas = book.SheetNames.flatMap((n) => Object.values(book.Sheets[n]).filter((c) => typeof c === "object" && c !== null && "f" in c).map((c) => (c as XLSX.CellObject).f!));
    expect(formulas.length).toBeGreaterThan(3);
    expect(formulas.some((f) => /undefined|NaN|\[object/.test(f))).toBe(false);
    // Every sheet referenced by a formula exists.
    for (const f of formulas) {
      for (const [, quoted, bare] of f.matchAll(/(?:'([^']+)'|\b([A-Za-z]+))!/g)) expect(info.sheets).toContain(quoted ?? bare);
    }
  });
});
