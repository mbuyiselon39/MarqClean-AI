/** Workspace records, insights, sample data, sharing, public portal and forms. */
import { isRecordType, type FormQuestion, type RecordType } from "../../shared/records";
import { planByKey } from "../../shared/plans";
import { all, email, first, HttpError, json, newId, randomToken, run, sha256, text } from "../core";
import { appOrigin, audit, body, rateLimit, requireAuth, Router, type Ctx } from "../http";
import { orgPlan, requireFeature } from "../plan";
import { createRecord, deleteRecord, getRecord, listRecords, present, updateRecord, type RecordRow } from "../records";
import { clearSampleData, loadSampleData } from "../sample";

function recordType(value: string): RecordType {
  if (!isRecordType(value)) throw new HttpError(404, "Unknown record type.");
  return value;
}

async function insights(ctx: Ctx, orgId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const q = <T>(sql: string, ...binds: unknown[]) => all<T>(ctx.db, sql, ...binds);
  const [projects, tasks, time, deals, tickets, invoices, runs, recon] = await Promise.all([
    q<{ status: string; health: string; n: number }>("SELECT status, json_extract(data, '$.health') AS health, COUNT(*) AS n FROM records WHERE org_id = ? AND type = 'project' GROUP BY status, health", orgId),
    q<{ open: number; overdue: number }>("SELECT SUM(status != 'done') AS open, SUM(status != 'done' AND day IS NOT NULL AND day < ?2) AS overdue FROM records WHERE org_id = ?1 AND type = 'task'", orgId, today),
    q<{ total: number; billable: number; unbilled: number }>(
      `SELECT COALESCE(SUM(CASE WHEN day >= ?2 THEN json_extract(data, '$.hours') END), 0) AS total,
              COALESCE(SUM(CASE WHEN day >= ?2 AND json_extract(data, '$.billable') = 'yes' THEN json_extract(data, '$.hours') END), 0) AS billable,
              COALESCE(SUM(CASE WHEN json_extract(data, '$.billable') = 'yes' AND status != 'invoiced' THEN json_extract(data, '$.hours') * COALESCE(json_extract(data, '$.rate'), 0) END), 0) AS unbilled
       FROM records WHERE org_id = ?1 AND type = 'time_entry'`, orgId, monthStart),
    q<{ stage: string; n: number; value: number }>("SELECT status AS stage, COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS value FROM records WHERE org_id = ? AND type = 'deal' GROUP BY status", orgId),
    q<{ priority: string; n: number; overdue: number }>("SELECT json_extract(data, '$.priority') AS priority, COUNT(*) AS n, SUM(day < ?2) AS overdue FROM records WHERE org_id = ?1 AND type = 'ticket' AND status IN ('open', 'pending') GROUP BY priority", orgId, today),
    q<{ currency: string; outstanding: number; overdue: number; paid: number }>(
      `SELECT json_extract(data, '$.currency') AS currency,
              COALESCE(SUM(CASE WHEN status IN ('sent', 'overdue') THEN amount_cents END), 0) AS outstanding,
              COALESCE(SUM(CASE WHEN status = 'overdue' OR (status = 'sent' AND json_extract(data, '$.due_date') < ?2) THEN amount_cents END), 0) AS overdue,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_cents END), 0) AS paid
       FROM records WHERE org_id = ?1 AND type = 'invoice' GROUP BY currency`, orgId, today),
    q<{ tool: string; n: number; rows: number }>("SELECT tool, COUNT(*) AS n, SUM(row_count) AS rows FROM processing_jobs WHERE org_id = ? AND created_at >= ? GROUP BY tool", orgId, Date.parse(monthStart)),
    q<{ exceptions: number; matched: number }>("SELECT COALESCE(SUM(mismatched + missing_in_source + missing_in_target + duplicates), 0) AS exceptions, COALESCE(SUM(matched), 0) AS matched FROM reconciliation_runs WHERE org_id = ?", orgId),
  ]);
  return { projects, tasks: tasks[0], time: time[0], deals, tickets, invoices, runs, reconciliation: recon[0] };
}

async function portalContext(ctx: Ctx, token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, "This portal link is not valid.");
  await rateLimit(ctx, `portal:${ctx.ip}`, 300, 3600_000);
  const link = await first<{ org_id: string; record_id: string }>(
    ctx.db, "SELECT org_id, record_id FROM share_tokens WHERE token_hash = ? AND kind = 'portal' AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)",
    await sha256(token), Date.now());
  if (!link) throw new HttpError(404, "This portal link is no longer active.");
  const company = await getRecord(ctx.db, link.org_id, "company", link.record_id);
  if (!company) throw new HttpError(404, "This portal link is no longer active.");
  const org = await first<{ name: string }>(ctx.db, "SELECT name FROM organisations WHERE id = ?", link.org_id);
  const { plan } = await orgPlan(ctx, link.org_id);
  requireFeature(plan, "clientPortal");
  return { orgId: link.org_id, company, orgName: org?.name ?? "", plan };
}

export function workspaceRoutes(router: Router) {
  router.get("/api/records/:type", async (ctx) => {
    const auth = await requireAuth(ctx);
    const items = await listRecords(ctx.db, auth.org.id, recordType(ctx.params.type), {
      parent: ctx.url.searchParams.get("parent"),
      status: ctx.url.searchParams.get("status"),
      q: ctx.url.searchParams.get("q"),
    });
    return json({ items });
  });

  router.post("/api/records/:type", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const type = recordType(ctx.params.type);
    const input = await body<Record<string, unknown>>(ctx);
    const { plan } = await orgPlan(ctx, auth.org.id);
    if (type === "time_entry" && !input.person) input.person = auth.user.name;
    if (type === "ticket_reply" && !input.author) input.author = auth.user.name;
    const row = await createRecord(ctx.db, { orgId: auth.org.id, type, input, userId: auth.user.id, plan });
    return json({ item: present(row) }, 201);
  });

  router.get("/api/records/:type/:id", async (ctx) => {
    const auth = await requireAuth(ctx);
    const row = await getRecord(ctx.db, auth.org.id, recordType(ctx.params.type), ctx.params.id);
    if (!row) throw new HttpError(404, "Not found.");
    return json({ item: present(row) });
  });

  router.patch("/api/records/:type/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const row = await updateRecord(ctx.db, auth.org.id, recordType(ctx.params.type), ctx.params.id, await body(ctx));
    return json({ item: present(row) });
  });

  router.delete("/api/records/:type/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const type = recordType(ctx.params.type);
    await deleteRecord(ctx.db, auth.org.id, type, ctx.params.id);
    await audit(ctx, "record.deleted", { userId: auth.user.id, orgId: auth.org.id, entity: type, entityId: ctx.params.id });
    return json({ ok: true });
  });

  router.get("/api/insights", async (ctx) => {
    const auth = await requireAuth(ctx);
    return json(await insights(ctx, auth.org.id));
  });

  router.post("/api/sample-data", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    await rateLimit(ctx, `sample:${auth.org.id}`, 5, 3600_000);
    await loadSampleData(ctx.db, auth.org.id, auth.user.id);
    return json({ ok: true }, 201);
  });

  router.delete("/api/sample-data", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    await clearSampleData(ctx.db, auth.org.id);
    return json({ ok: true });
  });

  // Client portal links
  router.get("/api/portal-links", async (ctx) => {
    const auth = await requireAuth(ctx);
    const links = await all(ctx.db,
      "SELECT s.id, s.record_id AS companyId, r.title AS company, s.created_at AS createdAt, s.expires_at AS expiresAt FROM share_tokens s LEFT JOIN records r ON r.id = s.record_id WHERE s.org_id = ? AND s.kind = 'portal' AND s.revoked_at IS NULL ORDER BY s.created_at DESC",
      auth.org.id);
    return json({ links });
  });

  router.post("/api/portal-links", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    const { plan } = await orgPlan(ctx, auth.org.id);
    requireFeature(plan, "clientPortal");
    const input = await body(ctx);
    const companyId = text(input.companyId, "Client", { max: 64 });
    if (!(await getRecord(ctx.db, auth.org.id, "company", companyId))) throw new HttpError(404, "Client not found.");
    const token = randomToken();
    await run(ctx.db, "INSERT INTO share_tokens (id, org_id, kind, record_id, token_hash, expires_at, created_at) VALUES (?, ?, 'portal', ?, ?, ?, ?)",
      newId("shr"), auth.org.id, companyId, await sha256(token), Date.now() + 180 * 86400_000, Date.now());
    await audit(ctx, "portal.link_created", { userId: auth.user.id, orgId: auth.org.id, entity: "company", entityId: companyId });
    return json({ url: `${appOrigin(ctx)}/portal/${token}` }, 201);
  });

  router.delete("/api/portal-links/:id", async (ctx) => {
    const auth = await requireAuth(ctx, "member");
    await run(ctx.db, "UPDATE share_tokens SET revoked_at = ? WHERE id = ? AND org_id = ?", Date.now(), ctx.params.id, auth.org.id);
    return json({ ok: true });
  });

  router.get("/api/public/portal/:token", async (ctx) => {
    const { orgId, company, orgName } = await portalContext(ctx, ctx.params.token);
    const rows = (sql: string, ...binds: unknown[]) => all<RecordRow>(ctx.db, sql, ...binds);
    const projects = await rows("SELECT * FROM records WHERE org_id = ? AND type = 'project' AND json_extract(data, '$.company_id') = ?", orgId, company.id);
    const projectIds = projects.map((p) => p.id);
    const tasks = projectIds.length
      ? await all<{ parent_id: string; total: number; done: number }>(ctx.db, `SELECT parent_id, COUNT(*) AS total, SUM(status = 'done') AS done FROM records WHERE org_id = ? AND type = 'task' AND parent_id IN (${projectIds.map(() => "?").join(",")}) GROUP BY parent_id`, orgId, ...projectIds)
      : [];
    const tickets = await rows("SELECT * FROM records WHERE org_id = ? AND type = 'ticket' AND parent_id = ? ORDER BY updated_at DESC LIMIT 100", orgId, company.id);
    const ticketIds = tickets.map((t) => t.id);
    const replies = ticketIds.length
      ? await rows(`SELECT * FROM records WHERE org_id = ? AND type = 'ticket_reply' AND parent_id IN (${ticketIds.map(() => "?").join(",")}) AND json_extract(data, '$.visibility') = 'public' ORDER BY created_at`, orgId, ...ticketIds)
      : [];
    const invoices = await rows("SELECT * FROM records WHERE org_id = ? AND type = 'invoice' AND parent_id = ? AND status != 'draft' AND status != 'void' ORDER BY day DESC", orgId, company.id);
    return json({
      workspace: orgName,
      client: company.title,
      projects: projects.map((p) => {
        const data = JSON.parse(p.data);
        const t = tasks.find((x) => x.parent_id === p.id);
        return { id: p.id, name: p.title, status: p.status, due: data.due_date ?? null, tasks: t?.total ?? 0, done: t?.done ?? 0 };
      }),
      tickets: tickets.map((t) => ({
        id: t.id, subject: t.title, status: t.status, createdAt: t.created_at, description: JSON.parse(t.data).description ?? "",
        replies: replies.filter((r) => r.parent_id === t.id).map((r) => ({ body: JSON.parse(r.data).body, author: JSON.parse(r.data).author, at: r.created_at })),
      })),
      invoices: invoices.map((i) => present(i)),
    });
  });

  router.post("/api/public/portal/:token/tickets", async (ctx) => {
    const { orgId, company, plan } = await portalContext(ctx, ctx.params.token);
    await rateLimit(ctx, `portal-write:${ctx.ip}`, 20, 3600_000);
    const input = await body(ctx);
    const row = await createRecord(ctx.db, {
      orgId, type: "ticket", userId: null, plan,
      input: {
        subject: text(input.subject, "Subject", { max: 200 }),
        description: text(input.description, "Description", { max: 8000 }),
        requester: text(input.requester, "Your name", { max: 120 }),
        requester_email: email(input.email),
        company_id: company.id,
        priority: "normal",
      },
    });
    return json({ id: row.id }, 201);
  });

  router.post("/api/public/portal/:token/tickets/:id/replies", async (ctx) => {
    const { orgId, company, plan } = await portalContext(ctx, ctx.params.token);
    await rateLimit(ctx, `portal-write:${ctx.ip}`, 20, 3600_000);
    const ticket = await getRecord(ctx.db, orgId, "ticket", ctx.params.id);
    if (!ticket || ticket.parent_id !== company.id) throw new HttpError(404, "Ticket not found.");
    const input = await body(ctx);
    await createRecord(ctx.db, {
      orgId, type: "ticket_reply", userId: null, plan,
      input: { ticket_id: ticket.id, body: text(input.body, "Reply", { max: 8000 }), author: text(input.author, "Your name", { max: 120 }), visibility: "public" },
    });
    await updateRecord(ctx.db, orgId, "ticket", ticket.id, { status: "open" });
    return json({ ok: true }, 201);
  });

  // Public intake forms
  async function openForm(ctx: Ctx) {
    const row = await first<RecordRow>(ctx.db, "SELECT * FROM records WHERE id = ? AND type = 'form'", ctx.params.id);
    if (!row) throw new HttpError(404, "This form does not exist.");
    const data = JSON.parse(row.data) as { name: string; intro?: string; creates?: string; state?: string; fields?: FormQuestion[] };
    const org = await first<{ name: string }>(ctx.db, "SELECT name FROM organisations WHERE id = ?", row.org_id);
    return { row, data, orgName: org?.name ?? "" };
  }

  router.get("/api/public/forms/:id", async (ctx) => {
    const { data, orgName } = await openForm(ctx);
    return json({ name: data.name, intro: data.intro ?? "", fields: data.fields ?? [], open: data.state !== "closed", workspace: orgName });
  });

  router.post("/api/public/forms/:id", async (ctx) => {
    const { row, data } = await openForm(ctx);
    await rateLimit(ctx, `form:${ctx.ip}`, 15, 3600_000);
    const input = await body<{ answers?: Record<string, unknown>; website?: string }>(ctx);
    if (input.website) return json({ ok: true }); // honeypot
    if (data.state === "closed") throw new HttpError(410, "This form is no longer accepting responses.");
    const questions = data.fields ?? [];
    if (!questions.length) throw new HttpError(410, "This form has no questions yet.");
    const answers = questions.map((q) => {
      const value = text(input.answers?.[q.id], q.label, { max: 4000, optional: !q.required });
      if (value && q.type === "email") email(value);
      return { question: q.label, type: q.type, value };
    });
    const emailAnswer = answers.find((a) => a.type === "email" && a.value)?.value;
    const summary = `${data.name}: ${answers.find((a) => a.value)?.value.slice(0, 80) ?? "response"}`;
    const description = answers.map((a) => `${a.question}: ${a.value || "-"}`).join("\n");
    const { plan } = await orgPlan(ctx, row.org_id);
    const limitsPlan = plan.features.includes("advancedWorkflows") ? plan : planByKey("free");
    await createRecord(ctx.db, { orgId: row.org_id, type: "submission", userId: null, plan: limitsPlan, input: { form_id: row.id, summary, answers: description } });
    if (data.creates === "ticket") {
      await createRecord(ctx.db, { orgId: row.org_id, type: "ticket", userId: null, plan: limitsPlan, input: { subject: summary.slice(0, 200), description, requester_email: emailAnswer ?? "" } });
    } else if (data.creates === "deal") {
      await createRecord(ctx.db, { orgId: row.org_id, type: "deal", userId: null, plan: limitsPlan, input: { name: summary.slice(0, 160), stage: "lead", notes: description.slice(0, 4000) } });
    }
    return json({ ok: true }, 201);
  });
}
