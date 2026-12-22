/**
 * Schemas for the workspace modules (projects, service desk, CRM, timesheets,
 * invoicing, forms). The browser renders forms and tables from these and the
 * API validates against the same definitions.
 */
export type FieldType = "text" | "textarea" | "number" | "money" | "date" | "select" | "ref" | "email" | "tel" | "lines" | "formFields";

export type Option = { value: string; label: string; tone?: "blue" | "green" | "red" | "amber" };

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Option[];
  ref?: RecordType;
  max?: number;
  placeholder?: string;
  help?: string;
  /** Show as a table column. */
  column?: boolean;
  /** Default value for new records. */
  initial?: string | number;
};

export type RecordType =
  | "project" | "task" | "time_entry"
  | "company" | "contact" | "deal" | "activity"
  | "ticket" | "ticket_reply"
  | "invoice"
  | "form" | "submission";

export type RecordDef = {
  type: RecordType;
  singular: string;
  plural: string;
  fields: FieldDef[];
  /** Field whose value is used as the record title. */
  title: string;
  /** Field whose value is the workflow status (drives board views). */
  status?: string;
  /** Field stored in the `day` column for sorting and filtering. */
  date?: string;
  /** Field stored in the `amount_cents` column. */
  amount?: string;
  /** Field stored in `parent_id`. */
  parent?: string;
  /** Counted against the plan's `projects` limit instead of recordsPerType. */
  countsAsProject?: boolean;
  /** Plan feature required to create records of this type. */
  feature?: "advancedWorkflows";
};

const o = (value: string, label: string, tone?: Option["tone"]): Option => ({ value, label, tone });

export const CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "BWP", "NAD", "KES", "NGN", "AUD", "AED"];

export const PROJECT_STATUSES = [o("planned", "Planned"), o("active", "Active", "blue"), o("on_hold", "On hold", "amber"), o("completed", "Completed", "green")];
export const TASK_STATUSES = [o("todo", "To do"), o("in_progress", "In progress", "blue"), o("review", "Review", "amber"), o("done", "Done", "green")];
export const DEAL_STAGES = [o("lead", "Lead"), o("qualified", "Qualified", "blue"), o("proposal", "Proposal", "blue"), o("negotiation", "Negotiation", "amber"), o("won", "Won", "green"), o("lost", "Lost", "red")];
export const TICKET_STATUSES = [o("open", "Open", "blue"), o("pending", "Waiting on customer", "amber"), o("resolved", "Resolved", "green"), o("closed", "Closed")];
export const PRIORITIES = [o("low", "Low"), o("normal", "Normal", "blue"), o("high", "High", "amber"), o("urgent", "Urgent", "red")];
export const INVOICE_STATUSES = [o("draft", "Draft"), o("sent", "Sent", "blue"), o("paid", "Paid", "green"), o("overdue", "Overdue", "red"), o("void", "Void")];

export const RECORD_DEFS: Record<RecordType, RecordDef> = {
  project: {
    type: "project", singular: "Project", plural: "Projects", title: "name", status: "status", date: "due_date", amount: "budget", countsAsProject: true,
    fields: [
      { key: "name", label: "Project name", type: "text", required: true, column: true, max: 160 },
      { key: "company_id", label: "Client", type: "ref", ref: "company", column: true },
      { key: "status", label: "Status", type: "select", options: PROJECT_STATUSES, initial: "active", column: true },
      { key: "health", label: "Health", type: "select", options: [o("on_track", "On track", "green"), o("at_risk", "At risk", "amber"), o("off_track", "Off track", "red")], initial: "on_track", column: true },
      { key: "start_date", label: "Start date", type: "date" },
      { key: "due_date", label: "Due date", type: "date", column: true },
      { key: "budget_hours", label: "Budget (hours)", type: "number" },
      { key: "budget", label: "Budget value", type: "money" },
      { key: "description", label: "Description", type: "textarea", max: 4000 },
    ],
  },
  task: {
    type: "task", singular: "Task", plural: "Tasks", title: "title", status: "status", date: "due_date", parent: "project_id",
    fields: [
      { key: "title", label: "Task", type: "text", required: true, column: true, max: 200 },
      { key: "project_id", label: "Project", type: "ref", ref: "project", required: true, column: true },
      { key: "status", label: "Status", type: "select", options: TASK_STATUSES, initial: "todo", column: true },
      { key: "priority", label: "Priority", type: "select", options: PRIORITIES, initial: "normal", column: true },
      { key: "assignee", label: "Assignee", type: "text", column: true, max: 80 },
      { key: "due_date", label: "Due date", type: "date", column: true },
      { key: "estimate_hours", label: "Estimate (hours)", type: "number" },
      { key: "notes", label: "Notes", type: "textarea", max: 4000 },
    ],
  },
  time_entry: {
    type: "time_entry", singular: "Time entry", plural: "Time entries", title: "description", status: "approval", date: "date", parent: "project_id",
    fields: [
      { key: "date", label: "Date", type: "date", required: true, column: true },
      { key: "project_id", label: "Project", type: "ref", ref: "project", required: true, column: true },
      { key: "description", label: "What did you work on?", type: "text", required: true, column: true, max: 300 },
      { key: "hours", label: "Hours", type: "number", required: true, column: true },
      { key: "billable", label: "Billable", type: "select", options: [o("yes", "Billable", "green"), o("no", "Non-billable")], initial: "yes", column: true },
      { key: "rate", label: "Hourly rate", type: "money" },
      { key: "person", label: "Person", type: "text", column: true, max: 80 },
      { key: "approval", label: "Approval", type: "select", options: [o("draft", "Draft"), o("submitted", "Submitted", "blue"), o("approved", "Approved", "green"), o("invoiced", "Invoiced", "amber")], initial: "draft", column: true },
    ],
  },
  company: {
    type: "company", singular: "Client", plural: "Clients", title: "name",
    fields: [
      { key: "name", label: "Company name", type: "text", required: true, column: true, max: 160 },
      { key: "industry", label: "Industry", type: "text", column: true, max: 80 },
      { key: "email", label: "Email", type: "email", column: true },
      { key: "phone", label: "Phone", type: "tel", column: true },
      { key: "address", label: "Address", type: "textarea", max: 500 },
      { key: "vat_number", label: "VAT number", type: "text", max: 40 },
      { key: "currency", label: "Billing currency", type: "select", options: CURRENCIES.map((c) => o(c, c)), initial: "ZAR" },
    ],
  },
  contact: {
    type: "contact", singular: "Contact", plural: "Contacts", title: "name", parent: "company_id",
    fields: [
      { key: "name", label: "Full name", type: "text", required: true, column: true, max: 120 },
      { key: "company_id", label: "Client", type: "ref", ref: "company", column: true },
      { key: "role", label: "Role", type: "text", column: true, max: 80 },
      { key: "email", label: "Email", type: "email", column: true },
      { key: "phone", label: "Phone", type: "tel", column: true },
      { key: "notes", label: "Notes", type: "textarea", max: 4000 },
    ],
  },
  deal: {
    type: "deal", singular: "Deal", plural: "Deals", title: "name", status: "stage", date: "close_date", amount: "value", parent: "company_id",
    fields: [
      { key: "name", label: "Deal name", type: "text", required: true, column: true, max: 160 },
      { key: "company_id", label: "Client", type: "ref", ref: "company", column: true },
      { key: "stage", label: "Stage", type: "select", options: DEAL_STAGES, initial: "lead", column: true },
      { key: "value", label: "Value", type: "money", column: true },
      { key: "close_date", label: "Expected close", type: "date", column: true },
      { key: "owner", label: "Owner", type: "text", column: true, max: 80 },
      { key: "notes", label: "Notes", type: "textarea", max: 4000 },
    ],
  },
  activity: {
    type: "activity", singular: "Activity", plural: "Activities", title: "summary", date: "date", parent: "deal_id",
    fields: [
      { key: "summary", label: "Summary", type: "text", required: true, column: true, max: 300 },
      { key: "kind", label: "Type", type: "select", options: [o("call", "Call"), o("meeting", "Meeting"), o("email", "Email"), o("note", "Note"), o("follow_up", "Follow-up", "amber")], initial: "note", column: true },
      { key: "deal_id", label: "Deal", type: "ref", ref: "deal", column: true },
      { key: "date", label: "Date", type: "date", column: true },
    ],
  },
  ticket: {
    type: "ticket", singular: "Ticket", plural: "Tickets", title: "subject", status: "status", date: "due_date", parent: "company_id",
    fields: [
      { key: "subject", label: "Subject", type: "text", required: true, column: true, max: 200 },
      { key: "company_id", label: "Client", type: "ref", ref: "company", column: true },
      { key: "requester", label: "Requester name", type: "text", column: true, max: 120 },
      { key: "requester_email", label: "Requester email", type: "email" },
      { key: "status", label: "Status", type: "select", options: TICKET_STATUSES, initial: "open", column: true },
      { key: "priority", label: "Priority", type: "select", options: PRIORITIES, initial: "normal", column: true },
      { key: "category", label: "Category", type: "select", options: [o("question", "Question"), o("incident", "Incident"), o("request", "Request"), o("problem", "Problem")], initial: "request" },
      { key: "assignee", label: "Assignee", type: "text", column: true, max: 80 },
      { key: "due_date", label: "Response due", type: "date", column: true, help: "Set from priority when left empty (urgent same day, high 1 day, normal 3, low 5)." },
      { key: "description", label: "Description", type: "textarea", max: 8000 },
    ],
  },
  ticket_reply: {
    type: "ticket_reply", singular: "Reply", plural: "Replies", title: "body", parent: "ticket_id",
    fields: [
      { key: "ticket_id", label: "Ticket", type: "ref", ref: "ticket", required: true },
      { key: "body", label: "Reply", type: "textarea", required: true, max: 8000 },
      { key: "author", label: "Author", type: "text", max: 120 },
      { key: "visibility", label: "Visibility", type: "select", options: [o("public", "Visible to client"), o("internal", "Internal note")], initial: "public" },
    ],
  },
  invoice: {
    type: "invoice", singular: "Invoice", plural: "Invoices", title: "number", status: "status", date: "issue_date", amount: "total", parent: "company_id",
    fields: [
      { key: "number", label: "Invoice number", type: "text", required: true, column: true, max: 40 },
      { key: "company_id", label: "Client", type: "ref", ref: "company", required: true, column: true },
      { key: "status", label: "Status", type: "select", options: INVOICE_STATUSES, initial: "draft", column: true },
      { key: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => o(c, c)), initial: "ZAR", column: true },
      { key: "issue_date", label: "Issue date", type: "date", required: true, column: true },
      { key: "due_date", label: "Due date", type: "date", column: true },
      { key: "items", label: "Line items", type: "lines" },
      { key: "tax_rate", label: "VAT / tax %", type: "number", initial: 15 },
      { key: "total", label: "Total", type: "money", column: true, help: "Calculated from the line items." },
      { key: "notes", label: "Notes and payment details", type: "textarea", max: 2000 },
    ],
  },
  form: {
    type: "form", singular: "Form", plural: "Forms", title: "name", status: "state", feature: "advancedWorkflows",
    fields: [
      { key: "name", label: "Form name", type: "text", required: true, column: true, max: 120 },
      { key: "intro", label: "Introduction shown to people filling it in", type: "textarea", max: 1000 },
      { key: "creates", label: "Each submission creates", type: "select", options: [o("ticket", "A service desk ticket"), o("deal", "A CRM lead"), o("none", "Nothing (just store it)")], initial: "ticket", column: true },
      { key: "state", label: "State", type: "select", options: [o("open", "Accepting responses", "green"), o("closed", "Closed")], initial: "open", column: true },
      { key: "fields", label: "Questions", type: "formFields" },
    ],
  },
  submission: {
    type: "submission", singular: "Submission", plural: "Submissions", title: "summary", parent: "form_id",
    fields: [
      { key: "form_id", label: "Form", type: "ref", ref: "form", required: true },
      { key: "summary", label: "Summary", type: "text", column: true, max: 300 },
      { key: "answers", label: "Answers", type: "textarea", max: 20000 },
    ],
  },
};

export type LineItem = { description: string; quantity: number; unitPrice: number };
export type FormQuestion = { id: string; label: string; type: "text" | "textarea" | "email" | "tel" | "select"; required: boolean; options?: string };

export const isRecordType = (value: string): value is RecordType => value in RECORD_DEFS;

export function lineTotals(items: LineItem[], taxRate: number) {
  const subtotal = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0);
  const tax = subtotal * ((Number(taxRate) || 0) / 100);
  return { subtotal: round2(subtotal), tax: round2(tax), total: round2(subtotal + tax) };
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export class ValidationError extends Error {
  constructor(message: string, readonly field?: string) {
    super(message);
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validate and normalise a record payload. Unknown keys are dropped. */
export function validateRecord(type: RecordType, input: unknown, partial = false): Record<string, unknown> {
  const def = RECORD_DEFS[type];
  if (typeof input !== "object" || input === null || Array.isArray(input)) throw new ValidationError("Invalid record data.");
  const source = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const field of def.fields) {
    const present = Object.prototype.hasOwnProperty.call(source, field.key);
    if (!present) {
      if (!partial) {
        if (field.initial !== undefined) out[field.key] = field.initial;
        else if (field.required) throw new ValidationError(`${field.label} is required.`, field.key);
      }
      continue;
    }
    const raw = source[field.key];
    if (raw === null || raw === undefined || raw === "") {
      if (field.required) throw new ValidationError(`${field.label} is required.`, field.key);
      out[field.key] = null;
      continue;
    }
    out[field.key] = coerce(field, raw);
  }
  return out;
}

function coerce(field: FieldDef, raw: unknown): unknown {
  const fail = (why: string): never => {
    throw new ValidationError(`${field.label}: ${why}`, field.key);
  };
  switch (field.type) {
    case "number":
    case "money": {
      const n = typeof raw === "number" ? raw : Number(String(raw).replace(/[\s,]/g, ""));
      if (!Number.isFinite(n) || Math.abs(n) > 1e12) fail("enter a number.");
      if (n < 0) fail("cannot be negative.");
      return round2(n);
    }
    case "date": {
      const s = String(raw);
      if (!DATE_RE.test(s) || Number.isNaN(Date.parse(s))) fail("use a valid date.");
      return s;
    }
    case "select": {
      const s = String(raw);
      if (!field.options?.some((opt) => opt.value === s)) fail("choose one of the listed options.");
      return s;
    }
    case "email": {
      const s = String(raw).trim();
      if (s.length > 254 || !EMAIL_RE.test(s)) fail("enter a valid email address.");
      return s.toLowerCase();
    }
    case "lines": {
      if (!Array.isArray(raw) || raw.length > 100) fail("add up to 100 line items.");
      return (raw as unknown[]).map((item) => {
        const line = (item ?? {}) as Record<string, unknown>;
        const quantity = Number(line.quantity) || 0;
        const unitPrice = Number(line.unitPrice) || 0;
        if (quantity < 0 || unitPrice < 0 || quantity > 1e9 || unitPrice > 1e12) fail("quantities and prices must be positive.");
        return { description: String(line.description ?? "").slice(0, 300), quantity: round2(quantity), unitPrice: round2(unitPrice) };
      });
    }
    case "formFields": {
      if (!Array.isArray(raw) || raw.length > 30) fail("add up to 30 questions.");
      return (raw as unknown[]).map((item, index) => {
        const q = (item ?? {}) as Record<string, unknown>;
        const label = String(q.label ?? "").trim().slice(0, 200);
        if (!label) fail(`question ${index + 1} needs a label.`);
        const type = ["text", "textarea", "email", "tel", "select"].includes(String(q.type)) ? String(q.type) : "text";
        return { id: String(q.id ?? `q${index + 1}`).slice(0, 40), label, type, required: Boolean(q.required), options: String(q.options ?? "").slice(0, 1000) };
      });
    }
    case "ref": {
      const s = String(raw);
      if (s.length > 64) fail("invalid reference.");
      return s;
    }
    default: {
      const s = String(raw).replace(/\u0000/g, "");
      const max = field.max ?? (field.type === "textarea" ? 8000 : 300);
      if (s.length > max) fail(`keep it under ${max} characters.`);
      return field.type === "textarea" ? s : s.trim();
    }
  }
}

/** Response due date derived from ticket priority. */
export function ticketDueDate(priority: string, from = new Date()) {
  const days = priority === "urgent" ? 0 : priority === "high" ? 1 : priority === "low" ? 5 : 3;
  const due = new Date(from);
  due.setUTCDate(due.getUTCDate() + days);
  return due.toISOString().slice(0, 10);
}
