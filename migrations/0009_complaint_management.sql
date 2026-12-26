-- Admin complaint workflow audit; complaint contents remain customer-visible only to Admin.
CREATE TABLE IF NOT EXISTS complaint_audit_log (
  id TEXT PRIMARY KEY,
  complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE RESTRICT,
  actor_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  old_status TEXT,
  new_status TEXT NOT NULL CHECK(new_status IN ('open','in_progress','resolved','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_complaint_audit_complaint_time ON complaint_audit_log(complaint_id, created_at);
