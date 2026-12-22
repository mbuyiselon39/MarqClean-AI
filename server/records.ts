/** Persistence for workspace records, shared by member, portal and form endpoints. */
import { lineTotals, RECORD_DEFS, ticketDueDate, validateRecord, ValidationError, type LineItem, type RecordType } from "../shared/records";
import type { Plan } from "../shared/plans";
import { all, first, HttpError, newId, run, stmt, type DB } from "./core";
import { requireFeature, requireUnder } from "./plan";

export type RecordRow = {
  id: string;
  org_id: string;
  type: RecordType;
  parent_id: string | null;
  title: string;
  status: string | null;
  day: string | null;
  amount_cents: number | null;
  data: string;
  is_sample: number;
  created_by: string | null;
  created_at: number;
  updated_at: number;
};

export const present = (row: RecordRow) => ({
  id: row.id,
  type: row.type,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  sample: Boolean(row.is_sample),
  data: JSON.parse(row.data) as Record<string, unknown>,
});

function validated(type: RecordType, input: unknown, partial: boolean) {
  try {
    return validateRecord(type, input, partial);
  } catch (e) {
    if (e instanceof ValidationError) throw new HttpError(400, e.message);
    throw e;
  }
}

async function checkRefs(db: DB, orgId: string, type: RecordType, data: Record<string, unknown>) {
  for (const field of RECORD_DEFS[type].fields) {
    const value = data[field.key];
    if (field.type !== "ref" || !value) continue;
    const found = await first(db, "SELECT id FROM records WHERE id = ? AND org_id = ? AND type = ?", value, orgId, field.ref);
    if (!found) throw new HttpError(400, `${field.label} no longer exists.`);
  }
}

function derive(type: RecordType, data: Record<string, unknown>) {
  if (type === "invoice") {
    data.total = lineTotals((data.items as LineItem[]) ?? [], Number(data.tax_rate ?? 0)).total;
  }
  if (type === "ticket" && !data.due_date) data.due_date = ticketDueDate(String(data.priority ?? "normal"));
}

function columns(type: RecordType, data: Record<string, unknown>) {
  const def = RECORD_DEFS[type];
  const amount = def.amount ? Number(data[def.amount] ?? NaN) : NaN;
  return {
    title: String(data[def.title] ?? "").slice(0, 300),
    status: def.status ? String(data[def.status] ?? "") : null,
    day: def.date && data[def.date] ? String(data[def.date]) : null,
    amount: Number.isFinite(amount) ? Math.round(amount * 100) : null,
    parent: def.parent && data[def.parent] ? String(data[def.parent]) : null,
  };
}

async function enforceLimits(db: DB, orgId: string, type: RecordType, plan: Plan) {
  const def = RECORD_DEFS[type];
  if (def.feature) requireFeature(plan, def.feature);
  const row = await first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM records WHERE org_id = ? AND type = ? AND is_sample = 0", orgId, type);
  const limit = def.countsAsProject ? plan.limits.projects : type === "ticket_reply" || type === "activity" ? plan.limits.recordsPerType * 10 : plan.limits.recordsPerType;
  requireUnder(row?.n ?? 0, limit, def.plural.toLowerCase(), plan);
}

export async function createRecord(
  db: DB,
  { orgId, type, input, userId, plan, sample = false }: { orgId: string; type: RecordType; input: unknown; userId: string | null; plan: Plan; sample?: boolean },
) {
  const data = validated(type, input, false);
  if (!sample) await enforceLimits(db, orgId, type, plan);
  await checkRefs(db, orgId, type, data);
  derive(type, data);
  const c = columns(type, data);
  const id = newId("rec");
  const now = Date.now();
  await run(db,
    "INSERT INTO records (id, org_id, type, parent_id, title, status, day, amount_cents, data, is_sample, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    id, orgId, type, c.parent, c.title, c.status, c.day, c.amount, JSON.stringify(data), sample ? 1 : 0, userId, now, now);
  return (await getRecord(db, orgId, type, id))!;
}

export async function getRecord(db: DB, orgId: string, type: RecordType, id: string) {
  return first<RecordRow>(db, "SELECT * FROM records WHERE id = ? AND org_id = ? AND type = ?", id, orgId, type);
}

export async function updateRecord(db: DB, orgId: string, type: RecordType, id: string, input: unknown) {
  const row = await getRecord(db, orgId, type, id);
  if (!row) throw new HttpError(404, "Not found.");
  const patch = validated(type, input, true);
  await checkRefs(db, orgId, type, patch);
  const data = { ...(JSON.parse(row.data) as Record<string, unknown>), ...patch };
  derive(type, data);
  const c = columns(type, data);
  await run(db, "UPDATE records SET parent_id = ?, title = ?, status = ?, day = ?, amount_cents = ?, data = ?, updated_at = ? WHERE id = ?",
    c.parent, c.title, c.status, c.day, c.amount, JSON.stringify(data), Date.now(), id);
  return (await getRecord(db, orgId, type, id))!;
}

const CHILDREN: Partial<Record<RecordType, RecordType[]>> = {
  project: ["task", "time_entry"],
  ticket: ["ticket_reply"],
  form: ["submission"],
  deal: ["activity"],
};

export async function deleteRecord(db: DB, orgId: string, type: RecordType, id: string) {
  const row = await getRecord(db, orgId, type, id);
  if (!row) throw new HttpError(404, "Not found.");
  const statements = [stmt(db, "DELETE FROM records WHERE id = ? AND org_id = ?", id, orgId)];
  for (const child of CHILDREN[type] ?? []) statements.push(stmt(db, "DELETE FROM records WHERE org_id = ? AND type = ? AND parent_id = ?", orgId, child, id));
  await db.batch(statements);
}

export async function listRecords(db: DB, orgId: string, type: RecordType, filters: { parent?: string | null; status?: string | null; q?: string | null }) {
  const where = ["org_id = ?", "type = ?"];
  const binds: unknown[] = [orgId, type];
  if (filters.parent) { where.push("parent_id = ?"); binds.push(filters.parent); }
  if (filters.status) { where.push("status = ?"); binds.push(filters.status); }
  if (filters.q) { where.push("(title LIKE ? OR data LIKE ?)"); const like = `%${filters.q.slice(0, 80)}%`; binds.push(like, like); }
  const rows = await all<RecordRow>(db, `SELECT * FROM records WHERE ${where.join(" AND ")} ORDER BY updated_at DESC LIMIT 1000`, ...binds);
  return rows.map(present);
}
