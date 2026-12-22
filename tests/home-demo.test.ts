import { describe, expect, it } from "vitest";
import { cleanTable, DEFAULT_CLEAN_OPTIONS } from "../shared/cleaning";
import { guessSide, matchTransactions } from "../shared/matcher";
import { DEMO_BANK, DEMO_CLEANED, DEMO_HEADERS, DEMO_INPUT, DEMO_LEDGER, DEMO_MATCHES, DEMO_STATS } from "../src/content/home-demo";

describe("landing page preview", () => {
  it("shows what the cleaning engine really does", () => {
    const outcome = cleanTable(DEMO_HEADERS, DEMO_INPUT, { ...DEFAULT_CLEAN_OPTIONS, cases: { 0: "title" }, formats: { 1: "phone", 2: "date", 3: "number" } });
    expect(outcome.rows).toEqual(DEMO_CLEANED);
    expect({ changedCells: outcome.changedCells, removedDuplicates: outcome.removedDuplicates }).toEqual(DEMO_STATS);
  });

  it("shows what the matcher really does", () => {
    const side = guessSide(["Date", "Reference", "Amount"]);
    const result = matchTransactions(DEMO_BANK, DEMO_LEDGER, { a: side, b: side, tolerance: 0, dateWindow: 3, suggestByAmount: false });
    expect(result.matched.map((p) => p.a.reference)).toEqual(["INV-1001"]);
    expect(result.mismatched.map((p) => [p.a.reference, p.a.amount, p.b.amount])).toEqual([["INV-1005", 875, 857]]);
    expect(result.onlyA.map((l) => l.reference)).toEqual(["INV-1007", "INV-1007"]);
    expect(result.onlyB.map((l) => l.reference)).toEqual(["INV-1007", "INV-1009"]);
    expect(result.duplicateReferences).toBe(1);
    expect(DEMO_MATCHES.map((m) => [m.reference, m.status])).toEqual([
      ["INV-1001", "Matched"], ["INV-1005", "Difference"], ["INV-1007", "Repeated"], ["INV-1009", "Not on statement"],
    ]);
  });
});
