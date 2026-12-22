/** Clearly-labelled demo data for new workspaces (Free plan demo). */
import { planByKey } from "../shared/plans";
import type { RecordType } from "../shared/records";
import { first, HttpError, newId, run, stmt, type DB } from "./core";
import { createRecord } from "./records";

const day = (offset: number) => new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10);

export async function loadSampleData(db: DB, orgId: string, userId: string) {
  const existing = await first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM records WHERE org_id = ? AND is_sample = 1", orgId);
  if (existing?.n) throw new HttpError(409, "Sample data is already loaded.");
  const plan = planByKey("enterprise");
  const add = async (type: RecordType, input: Record<string, unknown>) =>
    (await createRecord(db, { orgId, type, input, userId, plan, sample: true })).id;

  const acme = await add("company", { name: "Sample: Karoo Supplies", industry: "Retail", email: "accounts@karoo.example", currency: "ZAR" });
  const lumen = await add("company", { name: "Sample: Lumen Advisory", industry: "Professional services", email: "ops@lumen.example", currency: "USD" });
  await add("contact", { name: "Thandi Mokoena", company_id: acme, role: "Finance manager", email: "thandi@karoo.example" });
  await add("contact", { name: "Daniel Naidoo", company_id: lumen, role: "Operations lead", email: "daniel@lumen.example" });

  const p1 = await add("project", { name: "Sample: Month-end reconciliation", company_id: acme, status: "active", health: "on_track", start_date: day(-20), due_date: day(10), budget_hours: 40, budget: 24000 });
  const p2 = await add("project", { name: "Sample: Reporting dashboard", company_id: lumen, status: "active", health: "at_risk", start_date: day(-35), due_date: day(5), budget_hours: 30, budget: 2500 });
  await add("task", { title: "Import bank statements", project_id: p1, status: "done", assignee: "Sam", due_date: day(-12), estimate_hours: 3 });
  await add("task", { title: "Match supplier ledger", project_id: p1, status: "in_progress", priority: "high", assignee: "Sam", due_date: day(2), estimate_hours: 8 });
  await add("task", { title: "Review exceptions with client", project_id: p1, status: "todo", assignee: "Lerato", due_date: day(6), estimate_hours: 2 });
  await add("task", { title: "Define KPI list", project_id: p2, status: "review", assignee: "Lerato", due_date: day(-1), estimate_hours: 4 });
  await add("task", { title: "Build dashboard draft", project_id: p2, status: "in_progress", priority: "high", assignee: "Sam", due_date: day(3), estimate_hours: 12 });

  for (const [offset, project, hours, billable, description] of [
    [-1, p1, 3.5, "yes", "Matched August payments"], [-2, p2, 4, "yes", "Dashboard layout"], [-3, p1, 2, "yes", "Statement import"],
    [-4, p2, 1.5, "no", "Internal review"], [-6, p2, 5, "yes", "Data cleanup"],
  ] as const) {
    await add("time_entry", { date: day(offset), project_id: project, hours, billable, description, person: "Sam", rate: 600, approval: offset < -3 ? "approved" : "draft" });
  }

  await add("deal", { name: "Sample: Automation retainer", company_id: acme, stage: "proposal", value: 18000, close_date: day(14), owner: "Lerato" });
  await add("deal", { name: "Sample: Excel training", company_id: lumen, stage: "qualified", value: 6500, close_date: day(30), owner: "Sam" });
  await add("deal", { name: "Sample: Stock tracker build", stage: "lead", value: 9500, close_date: day(45), owner: "Sam" });

  const t1 = await add("ticket", { subject: "Sample: Statement totals do not match", company_id: acme, requester: "Thandi Mokoena", requester_email: "thandi@karoo.example", priority: "high", description: "The closing balance differs from our ledger by R1,250." });
  await add("ticket_reply", { ticket_id: t1, body: "Thanks. We found two bank charges not yet captured and will post them today.", author: "Support", visibility: "public" });
  await add("ticket", { subject: "Sample: Add a new report column", company_id: lumen, requester: "Daniel Naidoo", priority: "normal", status: "pending", description: "Please add margin % to the weekly report." });

  await add("invoice", { number: "INV-SAMPLE-001", company_id: acme, status: "sent", currency: "ZAR", issue_date: day(-18), due_date: day(-3), tax_rate: 15, items: [{ description: "Reconciliation support", quantity: 10, unitPrice: 600 }] });
  await add("invoice", { number: "INV-SAMPLE-002", company_id: lumen, status: "paid", currency: "USD", issue_date: day(-40), due_date: day(-10), tax_rate: 0, items: [{ description: "Dashboard design", quantity: 1, unitPrice: 850 }] });

  const trackerId = newId("trk");
  const now = Date.now();
  const columns = ["Reference", "Supplier", "Due date", "Amount", "Status"];
  await run(db, "INSERT INTO trackers (id, org_id, name, template_key, columns, created_at, updated_at) VALUES (?, ?, ?, 'sample', ?, ?, ?)",
    trackerId, orgId, "Sample: Outstanding payments", JSON.stringify(columns), now, now);
  const rows = [["INV-1042", "Protea Freight", day(-4), "4 320.00", "Overdue"], ["INV-1043", "Highveld Print", day(3), "1 150.50", "Due"], ["INV-1044", "Cape Cloud", day(9), "899.00", "Due"]];
  await db.batch(rows.map((r, i) => stmt(db, "INSERT INTO tracker_rows (id, tracker_id, org_id, data, position, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId("row"), trackerId, orgId, JSON.stringify(r), i, now)));
  await run(db, "INSERT INTO reports (id, org_id, user_id, title, kind, content, created_at) VALUES (?, ?, ?, ?, 'reconciliation', ?, ?)",
    newId("rep"), orgId, userId, "Sample: Supplier reconciliation", JSON.stringify({
      sample: true,
      metrics: [["Matched", 182], ["Amount mismatches", 6], ["Missing in ledger", 3], ["Missing in statement", 2], ["Duplicate references", 1]],
      notes: "Illustrative figures that show how a saved reconciliation report looks.",
    }), now);
}

export async function clearSampleData(db: DB, orgId: string) {
  await db.batch([
    stmt(db, "DELETE FROM records WHERE org_id = ? AND is_sample = 1", orgId),
    stmt(db, "DELETE FROM trackers WHERE org_id = ? AND template_key = 'sample'", orgId),
    stmt(db, "DELETE FROM reports WHERE org_id = ? AND job_id IS NULL AND content LIKE '{\"sample\":true%'", orgId),
  ]);
}
