/** A minimal D1 implementation over node:sqlite, for API tests. */
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function createTestD1() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const dir = new URL("../migrations/", import.meta.url);
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), "utf8"));
  const convert = (values: unknown[]) => values.map((v) => (v === undefined ? null : typeof v === "boolean" ? Number(v) : v)) as never[];

  const prepare = (query: string) => {
    let binds: unknown[] = [];
    const statement = {
      bind: (...values: unknown[]) => {
        binds = values;
        return statement;
      },
      first: async () => {
        const row = db.prepare(query).get(...convert(binds));
        return row ? { ...row } : null;
      },
      all: async () => ({ success: true, results: db.prepare(query).all(...convert(binds)).map((r) => ({ ...r })) }),
      run: async () => {
        db.prepare(query).run(...convert(binds));
        return { success: true };
      },
    };
    return statement;
  };

  return {
    raw: db,
    prepare,
    async batch(statements: Array<{ run: () => Promise<unknown> }>) {
      db.exec("BEGIN");
      try {
        for (const s of statements) await s.run();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return [];
    },
  };
}
