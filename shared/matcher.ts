/**
 * Transaction reconciliation: match two tables on a reference, with amount
 * tolerance and a date window. A repeated reference is ambiguous, so it is never
 * matched automatically: when exactly one pairing fits it is offered for review.
 */
import { daysBetween, parseAmount, parseDate } from "./values";

export type SideMap = { reference: number; amount: number; date: number | null };

export type MatchConfig = {
  a: SideMap;
  b: SideMap;
  tolerance: number;
  dateWindow: number;
  /** Also suggest pairs without a shared reference when amount and date fit uniquely. */
  suggestByAmount: boolean;
};

export type Line = { row: number; reference: string; amount: number | null; date: string | null; key: string };
export type Pair = { a: Line; b: Line; difference: number; note: string };

export type MatchResult = {
  matched: Pair[];
  mismatched: Pair[];
  suggested: Pair[];
  onlyA: Line[];
  onlyB: Line[];
  duplicateReferences: number;
  totals: { a: number; b: number; difference: number; matched: number; unmatchedA: number; unmatchedB: number };
};

const normalise = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

function lines(rows: string[][], map: SideMap): Line[] {
  return rows
    .map((r, i) => ({
      row: i + 2,
      reference: (r[map.reference] ?? "").trim(),
      amount: parseAmount(r[map.amount] ?? ""),
      date: map.date === null ? null : parseDate(r[map.date] ?? ""),
      key: normalise(r[map.reference] ?? ""),
    }))
    .filter((l) => l.reference || l.amount !== null);
}

const cents = (n: number) => Math.round(n * 100);

export function matchTransactions(rowsA: string[][], rowsB: string[][], config: MatchConfig): MatchResult {
  const a = lines(rowsA, config.a);
  const b = lines(rowsB, config.b);
  const tolerance = cents(Math.abs(config.tolerance));
  const within = (x: Line, y: Line) => {
    if (x.amount === null || y.amount === null) return false;
    if (Math.abs(cents(x.amount) - cents(y.amount)) > tolerance) return false;
    return !(x.date && y.date) || daysBetween(x.date, y.date) <= config.dateWindow;
  };
  const group = (list: Line[]) => {
    const map = new Map<string, Line[]>();
    for (const l of list) if (l.key) map.set(l.key, [...(map.get(l.key) ?? []), l]);
    return map;
  };
  const byKeyA = group(a);
  const byKeyB = group(b);
  const used = new Set<Line>();
  const matched: Pair[] = [];
  const mismatched: Pair[] = [];
  const suggested: Pair[] = [];
  let duplicateReferences = 0;
  const pair = (x: Line, y: Line, note: string): Pair => ({ a: x, b: y, difference: ((x.amount ?? 0) * 100 - (y.amount ?? 0) * 100) / 100, note });

  for (const [key, left] of byKeyA) {
    const right = byKeyB.get(key) ?? [];
    const duplicated = left.length > 1 || right.length > 1;
    if (duplicated) duplicateReferences++;
    if (!right.length) continue;
    if (!duplicated) {
      const [x, y] = [left[0], right[0]];
      used.add(x).add(y);
      if (within(x, y)) matched.push(pair(x, y, "Reference and amount agree"));
      else {
        const amountOk = x.amount !== null && y.amount !== null && Math.abs(cents(x.amount) - cents(y.amount)) <= tolerance;
        mismatched.push(pair(x, y, amountOk ? "Dates are outside the window" : "Amounts differ"));
      }
      continue;
    }
    for (const x of left) {
      const candidates = right.filter((y) => !used.has(y) && within(x, y));
      if (candidates.length !== 1) continue;
      const y = candidates[0];
      if (left.filter((other) => !used.has(other) && within(other, y)).length !== 1) continue;
      used.add(x).add(y);
      suggested.push(pair(x, y, "Repeated reference: confirm this pairing"));
    }
  }

  if (config.suggestByAmount) {
    const restA = a.filter((l) => !used.has(l));
    const restB = b.filter((l) => !used.has(l));
    for (const x of restA) {
      const candidates = restB.filter((y) => !used.has(y) && within(x, y));
      if (candidates.length !== 1 || restA.filter((o) => !used.has(o) && within(o, candidates[0])).length !== 1) continue;
      used.add(x).add(candidates[0]);
      suggested.push(pair(x, candidates[0], "Same amount and date, different reference"));
    }
  }

  const sum = (list: Line[]) => list.reduce((s, l) => s + cents(l.amount ?? 0), 0) / 100;
  const onlyA = a.filter((l) => !used.has(l));
  const onlyB = b.filter((l) => !used.has(l));
  return {
    matched, mismatched, suggested, onlyA, onlyB, duplicateReferences,
    totals: {
      a: sum(a), b: sum(b), difference: (cents(sum(a)) - cents(sum(b))) / 100,
      matched: sum(matched.map((p) => p.a)), unmatchedA: sum(onlyA), unmatchedB: sum(onlyB),
    },
  };
}

/** Pick the most likely reference, amount and date columns from the headers. */
export function guessSide(headers: string[]): SideMap {
  const find = (patterns: RegExp[], fallback: number) => {
    for (const p of patterns) {
      const i = headers.findIndex((h) => p.test(h.toLowerCase()));
      if (i >= 0) return i;
    }
    return fallback;
  };
  const date = find([/date/], -1);
  return {
    reference: find([/^ref/, /reference/, /invoice|inv\b|document|doc no/, /transaction id|txn/, /desc|narrat|detail/], 0),
    amount: find([/^amount/, /amount|value/, /total/, /debit|credit/, /balance/], Math.max(0, headers.length - 1)),
    date: date >= 0 ? date : null,
  };
}
