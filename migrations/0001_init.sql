-- MarqClean AI control plane (Cloudflare D1 / SQLite).
-- Money is stored in integer cents; timestamps are epoch milliseconds.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  email_verified_at INTEGER,
  is_platform_admin INTEGER NOT NULL DEFAULT 0,
  disabled_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE organisations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  industry TEXT,
  currency TEXT NOT NULL DEFAULT 'ZAR',
  owner_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);

CREATE TABLE roles (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL
);
INSERT INTO roles (key, name, description) VALUES
  ('owner', 'Owner', 'Full access including billing and deleting the workspace'),
  ('admin', 'Admin', 'Manage members, settings and all records'),
  ('member', 'Member', 'Create and edit records and runs'),
  ('viewer', 'Viewer', 'Read-only access');

CREATE TABLE memberships (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL REFERENCES roles(key),
  created_at INTEGER NOT NULL,
  UNIQUE (org_id, user_id)
);

CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL REFERENCES roles(key),
  token_hash TEXT NOT NULL UNIQUE,
  invited_by TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  accepted_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  org_id TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('verify', 'reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE TABLE plans (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER,
  interval TEXT NOT NULL DEFAULT 'month'
);
INSERT INTO plans (key, name, price_cents) VALUES
  ('free', 'Free', 0),
  ('starter', 'Starter', 19900),
  ('business', 'Business', 59900),
  ('professional', 'Professional', 149900),
  ('enterprise', 'Enterprise', NULL);

CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  plan_key TEXT NOT NULL REFERENCES plans(key),
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'past_due', 'cancelled', 'expired')),
  provider TEXT NOT NULL CHECK (provider IN ('payfast', 'manual')),
  provider_token TEXT,
  m_payment_id TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL,
  current_period_start INTEGER,
  current_period_end INTEGER,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
  failed_notice_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX subscriptions_org ON subscriptions (org_id, status);

CREATE TABLE payment_events (
  id TEXT PRIMARY KEY,
  org_id TEXT,
  subscription_id TEXT,
  purchase_id TEXT,
  provider TEXT NOT NULL,
  provider_payment_id TEXT UNIQUE,
  m_payment_id TEXT,
  status TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('template', 'service')),
  price_cents INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled')),
  m_payment_id TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);

CREATE TABLE invoices (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  number TEXT UNIQUE,
  subscription_id TEXT,
  purchase_id TEXT,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'ZAR',
  status TEXT NOT NULL DEFAULT 'paid',
  issued_at INTEGER NOT NULL
);

CREATE TABLE uploaded_files (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  kind TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  column_count INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT,
  -- File contents never leave the device; only metadata is stored.
  storage TEXT NOT NULL DEFAULT 'device',
  created_at INTEGER NOT NULL
);
CREATE INDEX files_org ON uploaded_files (org_id, created_at);

CREATE TABLE processing_jobs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
  tool TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX jobs_org ON processing_jobs (org_id, created_at);

CREATE TABLE processing_results (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES processing_jobs(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE reconciliation_runs (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES processing_jobs(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  key_field TEXT,
  source_name TEXT NOT NULL,
  target_name TEXT NOT NULL,
  matched INTEGER NOT NULL,
  mismatched INTEGER NOT NULL,
  missing_in_target INTEGER NOT NULL,
  missing_in_source INTEGER NOT NULL,
  duplicates INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  job_id TEXT,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX reports_org ON reports (org_id, created_at);

CREATE TABLE trackers (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_key TEXT,
  columns TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE tracker_rows (
  id TEXT PRIMARY KEY,
  tracker_id TEXT NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL,
  data TEXT NOT NULL,
  position INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX tracker_rows_tracker ON tracker_rows (tracker_id, position);

CREATE TABLE template_downloads (
  id TEXT PRIMARY KEY,
  template_slug TEXT NOT NULL,
  user_id TEXT,
  created_at INTEGER NOT NULL
);

-- Workspace modules: projects, tasks, time, CRM, service desk, invoicing, forms.
CREATE TABLE records (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  parent_id TEXT,
  title TEXT NOT NULL,
  status TEXT,
  day TEXT,
  amount_cents INTEGER,
  data TEXT NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX records_org_type ON records (org_id, type, updated_at);
CREATE INDEX records_parent ON records (org_id, parent_id);

CREATE TABLE share_tokens (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('portal', 'form')),
  record_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'pending', 'resolved', 'closed')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE support_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id TEXT,
  from_staff INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE sales_enquiries (
  id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  industry TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  automation_type TEXT NOT NULL,
  current_process TEXT NOT NULL,
  business_problem TEXT NOT NULL,
  workload TEXT NOT NULL,
  desired_outcome TEXT NOT NULL,
  budget_range TEXT NOT NULL,
  timeline TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'new',
  value_cents INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE enquiry_events (
  id TEXT PRIMARY KEY,
  enquiry_id TEXT NOT NULL REFERENCES sales_enquiries(id) ON DELETE CASCADE,
  user_id TEXT,
  detail TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  org_id TEXT,
  user_id TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX audit_created ON audit_events (created_at);

-- Delivery log only. Message bodies (which contain links) are never stored.
CREATE TABLE email_outbox (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  template TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'not_configured')),
  error TEXT,
  created_at INTEGER NOT NULL
);

-- Excel templates sold or given away from /templates. Prices are set in admin.
INSERT INTO products (id, slug, name, kind, price_cents, active, updated_at) VALUES
  ('prd_ops_toolkit', 'operations-manager-toolkit', 'Operations Manager Excel Toolkit', 'template', 0, 1, 0),
  ('prd_payments', 'payment-tracking', 'Payment Tracking', 'template', 0, 1, 0),
  ('prd_invoices', 'invoice-management', 'Invoice Management', 'template', 0, 1, 0),
  ('prd_reconciliation', 'reconciliation', 'Reconciliation', 'template', 0, 1, 0),
  ('prd_expenses', 'business-expense-tracker', 'Business Expense Tracker', 'template', 0, 1, 0),
  ('prd_actions', 'task-action-tracker', 'Task and Action Tracker', 'template', 0, 1, 0),
  ('prd_mgmt_report', 'management-reporting', 'Management Reporting', 'template', 0, 1, 0),
  ('prd_dashboard', 'small-business-dashboard', 'Small Business Dashboard', 'template', 0, 1, 0);
