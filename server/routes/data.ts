/** Processing runs, files, reports and trackers. Only metadata and summaries are stored. */
import { all, first, HttpError, int, json, newId, oneOf, run, stmt, text } from "../core";
import { audit, body, requireAuth, Router } from "../http";
import { orgPlan, requireUnder, usage } from "../plan";

const MAX_SUMMARY = 60_000;

function summaryJson(value: unknown, label: string) {
  if (typeof value !== "object" || value === null) throw new HttpError(400, `${label} is required.`);
  const s = JSON.stringify(value);
  if (s.length > MAX_SUMMARY) throw new HttpError(413, `${label} is too large.`);
  return s;
}

function fileMeta(input: unknown) {
  const f = (input ?? {}) as Record<string, unknown>;
  return {
    name: text(f.name, "File name", { max: 260 }),
    size: int(f.size, "File size", { max: 200 * 1024 * 1024 }),
    kind: text(f.kind, "File type", { max: 20 }),
    rows: int(f.rows, "Row count", { max: 5_000_000 }),
    columns: int(f.columns, "Column count", { max: 20_000 }),
    sha256: typeof f.sha256 === "string" && /^[a-f0-9]{64}$/.test(f.sha256) ? f.sha256 : null,
  };
}

export function dataRoutes(router: Router) {
  router.post("/api/runs", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const input = await body(ctx, 200_000);
    const tool = oneOf(input.tool, ["cleaning", "reconciliation"] as const, "tool");
    const name = text(input.name, "Run name", { max: 160 });
    const source = fileMeta(input.file);
    const target = tool === "reconciliation" ? fileMeta(input.targetFile) : null;
    const summary = summaryJson(input.summary, "Summary");
    const saveReport = input.saveReport !== false;
    const { plan } = await orgPlan(ctx, auth.org.id);
    const used = await usage(ctx.db, auth.org.id);
    requireUnder(used.runs, plan.limits.runsPerMonth, "saved runs a month", plan);
    const rows = Math.max(source.rows, target?.rows ?? 0);
    if (rows > plan.limits.rowsPerRun) {
      throw new HttpError(402, `This file has ${rows.toLocaleString("en-ZA")} rows. Your ${plan.name} plan saves up to ${plan.limits.rowsPerRun.toLocaleString("en-ZA")} rows per run.`, "upgrade_required");
    }
    if (saveReport) requireUnder(used.reports, plan.limits.savedReports, "saved reports", plan);

    const now = Date.now();
    const jobId = newId("job");
    const sourceId = newId("fil");
    const fileRow = (id: string, f: ReturnType<typeof fileMeta>) =>
      stmt(ctx.db, "INSERT INTO uploaded_files (id, org_id, user_id, name, size_bytes, kind, row_count, column_count, sha256, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        id, auth.org.id, auth.user.id, f.name, f.size, f.kind, f.rows, f.columns, f.sha256, now);
    const statements = [
      fileRow(sourceId, source),
      stmt(ctx.db, "INSERT INTO processing_jobs (id, org_id, user_id, file_id, tool, name, status, row_count, created_at) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?)",
        jobId, auth.org.id, auth.user.id, sourceId, tool, name, rows, now),
      stmt(ctx.db, "INSERT INTO processing_results (id, job_id, org_id, summary, created_at) VALUES (?, ?, ?, ?, ?)", newId("res"), jobId, auth.org.id, summary, now),
    ];
    if (target) {
      statements.splice(1, 0, fileRow(newId("fil"), target));
      const r = (input.reconciliation ?? {}) as Record<string, unknown>;
      statements.push(stmt(ctx.db,
        "INSERT INTO reconciliation_runs (id, job_id, org_id, key_field, source_name, target_name, matched, mismatched, missing_in_target, missing_in_source, duplicates, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        newId("rec"), jobId, auth.org.id, text(r.keyField, "Key field", { max: 120, optional: true }), source.name, target.name,
        int(r.matched, "Matched"), int(r.mismatched, "Mismatched"), int(r.missingInTarget, "Missing in target"), int(r.missingInSource, "Missing in source"), int(r.duplicates, "Duplicates"), now));
    }
    let reportId: string | null = null;
    if (saveReport) {
      reportId = newId("rep");
      statements.push(stmt(ctx.db, "INSERT INTO reports (id, org_id, user_id, job_id, title, kind, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        reportId, auth.org.id, auth.user.id, jobId, name, tool, summary, now));
    }
    await ctx.db.batch(statements);
    await audit(ctx, `run.${tool}`, { userId: auth.user.id, orgId: auth.org.id, entity: "job", entityId: jobId, detail: { rows } });
    return json({ id: jobId, reportId }, 201);
  });

  router.get("/api/runs", async (ctx) => {
    const auth = await requireAuth(ctx);
    const items = await all(ctx.db,
      "SELECT j.id, j.tool, j.name, j.status, j.row_count AS rows, j.created_at AS createdAt, f.name AS fileName, r.id AS reportId FROM processing_jobs j LEFT JOIN uploaded_files f ON f.id = j.file_id LEFT JOIN reports r ON r.job_id = j.id WHERE j.org_id = ? ORDER BY j.created_at DESC LIMIT 200",
      auth.org.id);
    return json({ items });
  });

  router.get("/api/files", async (ctx) => {
    const auth = await requireAuth(ctx);
    const items = await all(ctx.db, "SELECT id, name, size_bytes AS size, kind, row_count AS rows, column_count AS columns, created_at AS createdAt FROM uploaded_files WHERE org_id = ? ORDER BY created_at DESC LIMIT 500", auth.org.id);
    return json({ items });
  });

  router.delete("/api/files/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    await run(ctx.db, "DELETE FROM uploaded_files WHERE id = ? AND org_id = ?", ctx.params.id, auth.org.id);
    return json({ ok: true });
  });

  router.get("/api/reports", async (ctx) => {
    const auth = await requireAuth(ctx);
    const items = await all(ctx.db, "SELECT id, title, kind, created_at AS createdAt FROM reports WHERE org_id = ? ORDER BY created_at DESC LIMIT 500", auth.org.id);
    return json({ items });
  });

  router.get("/api/reports/:id", async (ctx) => {
    const auth = await requireAuth(ctx);
    const row = await first<{ id: string; title: string; kind: string; content: string; created_at: number }>(ctx.db, "SELECT * FROM reports WHERE id = ? AND org_id = ?", ctx.params.id, auth.org.id);
    if (!row) throw new HttpError(404, "Report not found.");
    return json({ id: row.id, title: row.title, kind: row.kind, createdAt: row.created_at, content: JSON.parse(row.content) });
  });

  router.delete("/api/reports/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    await run(ctx.db, "DELETE FROM reports WHERE id = ? AND org_id = ?", ctx.params.id, auth.org.id);
    return json({ ok: true });
  });

  // Trackers
  const cells = (value: unknown, width: number) => {
    if (!Array.isArray(value)) throw new HttpError(400, "Row values are required.");
    return JSON.stringify(Array.from({ length: width }, (_, i) => String(value[i] ?? "").slice(0, 2000)));
  };
  const columnList = (value: unknown) => {
    if (!Array.isArray(value) || !value.length || value.length > 30) throw new HttpError(400, "Add between 1 and 30 columns.");
    return value.map((c, i) => text(c, `Column ${i + 1}`, { max: 80 }));
  };
  const getTracker = async (ctx: Parameters<Parameters<Router["get"]>[1]>[0], orgId: string) => {
    const row = await first<{ id: string; name: string; columns: string; template_key: string | null }>(ctx.db, "SELECT * FROM trackers WHERE id = ? AND org_id = ?", ctx.params.id, orgId);
    if (!row) throw new HttpError(404, "Tracker not found.");
    return { ...row, columns: JSON.parse(row.columns) as string[] };
  };

  router.get("/api/trackers", async (ctx) => {
    const auth = await requireAuth(ctx);
    const items = await all<{ columns: string }>(ctx.db,
      "SELECT t.id, t.name, t.columns, t.updated_at AS updatedAt, (SELECT COUNT(*) FROM tracker_rows r WHERE r.tracker_id = t.id) AS rows FROM trackers t WHERE t.org_id = ? ORDER BY t.updated_at DESC",
      auth.org.id);
    return json({ items: items.map((t) => ({ ...t, columns: JSON.parse(t.columns) })) });
  });

  router.post("/api/trackers", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const input = await body(ctx);
    const { plan } = await orgPlan(ctx, auth.org.id);
    requireUnder((await usage(ctx.db, auth.org.id)).trackers, plan.limits.trackers, "trackers", plan);
    const id = newId("trk");
    const now = Date.now();
    // "sample" marks demo data, which plan limits ignore, so clients cannot set it.
    const templateKey = text(input.templateKey, "Template", { max: 60, optional: true });
    await run(ctx.db, "INSERT INTO trackers (id, org_id, name, template_key, columns, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      id, auth.org.id, text(input.name, "Tracker name", { max: 120 }), templateKey === "sample" ? null : templateKey || null, JSON.stringify(columnList(input.columns)), now, now);
    return json({ id }, 201);
  });

  router.get("/api/trackers/:id", async (ctx) => {
    const auth = await requireAuth(ctx);
    const tracker = await getTracker(ctx, auth.org.id);
    const rows = await all<{ id: string; data: string }>(ctx.db, "SELECT id, data FROM tracker_rows WHERE tracker_id = ? ORDER BY position LIMIT 5000", tracker.id);
    return json({ id: tracker.id, name: tracker.name, columns: tracker.columns, rows: rows.map((r) => ({ id: r.id, values: JSON.parse(r.data) })) });
  });

  router.delete("/api/trackers/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const tracker = await getTracker(ctx, auth.org.id);
    await run(ctx.db, "DELETE FROM trackers WHERE id = ?", tracker.id);
    return json({ ok: true });
  });

  router.post("/api/trackers/:id/rows", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const tracker = await getTracker(ctx, auth.org.id);
    const input = await body<{ values?: unknown; rows?: unknown[] }>(ctx, 500_000);
    const rows = input.rows ?? [input.values ?? []];
    if (!Array.isArray(rows) || rows.length > 500) throw new HttpError(400, "Add up to 500 rows at a time.");
    const { plan } = await orgPlan(ctx, auth.org.id);
    const stats = await first<{ n: number; top: number }>(ctx.db, "SELECT COUNT(*) AS n, COALESCE(MAX(position), -1) AS top FROM tracker_rows WHERE tracker_id = ?", tracker.id);
    requireUnder((stats?.n ?? 0) + rows.length - 1, plan.limits.rowsPerRun, "rows per tracker", plan);
    const now = Date.now();
    const ids = rows.map(() => newId("row"));
    await ctx.db.batch([
      ...rows.map((r, i) => stmt(ctx.db, "INSERT INTO tracker_rows (id, tracker_id, org_id, data, position, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        ids[i], tracker.id, auth.org.id, cells(r, tracker.columns.length), (stats?.top ?? -1) + 1 + i, now)),
      stmt(ctx.db, "UPDATE trackers SET updated_at = ? WHERE id = ?", now, tracker.id),
    ]);
    return json({ ids }, 201);
  });

  router.patch("/api/trackers/:id/rows/:row", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const tracker = await getTracker(ctx, auth.org.id);
    const input = await body(ctx);
    await run(ctx.db, "UPDATE tracker_rows SET data = ?, updated_at = ? WHERE id = ? AND tracker_id = ?", cells(input.values, tracker.columns.length), Date.now(), ctx.params.row, tracker.id);
    return json({ ok: true });
  });

  router.delete("/api/trackers/:id/rows/:row", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const tracker = await getTracker(ctx, auth.org.id);
    await run(ctx.db, "DELETE FROM tracker_rows WHERE id = ? AND tracker_id = ?", ctx.params.row, tracker.id);
    return json({ ok: true });
  });
}
