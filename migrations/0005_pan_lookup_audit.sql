-- Audit PAN lookup attempts without retaining Aadhaar or PAN values.
CREATE TABLE IF NOT EXISTS pan_lookup_audit (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  outcome_code TEXT NOT NULL,
  http_status INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_pan_lookup_audit_customer_time ON pan_lookup_audit(customer_id, created_at);
