-- Privacy-preserving PAN lookup audit. Never store Aadhaar or PAN values.
CREATE TABLE IF NOT EXISTS pan_lookup_audit (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN (
    'success','no_match','provider_error','provider_requires_verification',
    'connection_error','rate_limited'
  )),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_pan_lookup_audit_customer_time
  ON pan_lookup_audit(customer_id, created_at);
