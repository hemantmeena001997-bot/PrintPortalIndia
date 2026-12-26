-- Customer order intake and privacy-conscious administrative order audit.
ALTER TABLE print_orders ADD COLUMN quoted_amount_paise INTEGER
  CHECK(quoted_amount_paise IS NULL OR quoted_amount_paise >= 0);

CREATE TABLE IF NOT EXISTS order_audit_log (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES print_orders(id) ON DELETE RESTRICT,
  actor_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK(action IN ('created','status_changed','quote_set')),
  old_status TEXT,
  new_status TEXT,
  quoted_amount_paise INTEGER CHECK(quoted_amount_paise IS NULL OR quoted_amount_paise >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_order_audit_order_time ON order_audit_log(order_id, created_at);
