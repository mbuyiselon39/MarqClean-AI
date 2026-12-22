import { describe, expect, it } from "vitest";
import { cleanTable, DEFAULT_CLEAN_OPTIONS } from "../shared/cleaning";
import { guessSide, matchTransactions } from "../shared/matcher";
import { profileTable } from "../shared/quality";
import { parseAmount, parseDate } from "../shared/values";

describe("value parsing", () => {
  it("reads South African and international amounts", () => {
    const cases: [string, number | null][] = [
      ["R 1 234,50", 1234.5], ["1,234.50", 1234.5], ["1.234,50", 1234.5], ["(35.00)", -35], ["35.00-", -35], ["-R12", -12],
      ["ZAR 4 320", 4320], ["1,000,000", 1000000], ["12,5", 12.5], ["abc", null], ["", null], ["120 DR", -120],
    ];
    for (const [raw, value] of cases) expect(parseAmount(raw), raw).toBe(value);
  });
  it("reads day-first and ISO dates and rejects impossible ones", () => {
    expect(parseDate("2026-03-05")).toBe("2026-03-05");
    expect(parseDate("05/03/2026")).toBe("2026-03-05");
    expect(parseDate("5 March 2026")).toBe("2026-03-05");
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("hello")).toBeNull();
  });
});

describe("health check", () => {
  it("counts duplicates, gaps and type mismatches", () => {
    const p = profileTable(["Name", "Amount", "Email"], [
      ["Ann", "10", "a@x.co"], ["Bob", "20", ""], ["Ann", "10", "a@x.co"], ["Cat", "abc", "c@x.co"], ["Dan", "30", "bad-email"], ["", "", ""],
    ]);
    expect(p.rows).toBe(5);
    expect(p.columns).toBe(3);
    expect(p.duplicateRows).toBe(1);
    expect(p.emptyRows).toBe(1);
    expect(p.missingCells).toBe(1);
    expect(p.fields[1]).toMatchObject({ type: "number", inconsistent: 1 });
    expect(p.fields[2]).toMatchObject({ type: "email", inconsistent: 1 });
    expect(p.score).toBeLessThan(85);
  });
});

describe("cleaning", () => {
  it("applies formats, casing, fill and duplicate keys", () => {
    const out = cleanTable(["name", "phone", "date", "city"], [
      ["  thandi   mokoena ", "082 123 4567", "1/12/2026", ""],
      ["THANDI MOKOENA", "+27821234567", "2026-12-01", "Durban"],
      ["", "", "", ""],
    ], { ...DEFAULT_CLEAN_OPTIONS, cases: { 0: "title" }, formats: { 1: "phone", 2: "date" }, fill: { 3: "Unknown" }, duplicateKeys: [0, 1] });
    expect(out.rows).toEqual([["Thandi Mokoena", "+27 82 123 4567", "2026-12-01", "Unknown"]]);
    expect(out.removedDuplicates).toBe(1);
    expect(out.removedEmpty).toBe(1);
  });
  it("never merges rows whose duplicate key is blank", () => {
    const out = cleanTable(["email", "n"], [["", "1"], ["", "2"]], { ...DEFAULT_CLEAN_OPTIONS, duplicateKeys: [0] });
    expect(out.rows).toHaveLength(2);
  });
});

describe("transaction matching", () => {
  const headers = ["Date", "Reference", "Amount"];
  const bank = [["2026-12-01", "INV-1", "100.00"], ["2026-12-02", "INV-2", "250.00"], ["2026-12-03", "FEES", "-35.00"], ["2026-12-04", "RENT", "900"], ["2026-12-11", "RENT", "900"], ["2026-12-05", "XYZ", "55"]];
  const ledger = [["2026-12-01", "inv 1", "R100.01"], ["2026-12-02", "INV-2", "205.00"], ["2026-12-04", "RENT", "900"], ["2026-12-11", "RENT", "900"], ["2026-12-05", "Q-9", "55"]];

  it("guesses columns and matches with tolerance, keeping ambiguity visible", () => {
    const side = guessSide(headers);
    expect(side).toEqual({ reference: 1, amount: 2, date: 0 });
    const r = matchTransactions(bank, ledger, { a: side, b: side, tolerance: 0.05, dateWindow: 3, suggestByAmount: true });
    expect(r.matched.map((p) => p.a.reference)).toEqual(["INV-1"]);
    expect(r.mismatched.map((p) => [p.a.reference, p.difference])).toEqual([["INV-2", 45]]);
    // RENT appears twice, so both pairings wait for a person to confirm them.
    expect(r.suggested.map((p) => [p.a.reference, p.b.reference])).toEqual([["RENT", "RENT"], ["RENT", "RENT"], ["XYZ", "Q-9"]]);
    expect(r.onlyA.map((l) => l.reference)).toEqual(["FEES"]);
    expect(r.duplicateReferences).toBe(1);
  });

  it("does not guess between identical repeated lines", () => {
    const rows = [["2026-12-04", "RENT", "900"], ["2026-12-04", "RENT", "900"]];
    const r = matchTransactions(rows, rows, { a: guessSide(headers), b: guessSide(headers), tolerance: 0, dateWindow: 0, suggestByAmount: false });
    expect(r.matched).toHaveLength(0);
    expect(r.onlyA).toHaveLength(2);
  });
});
