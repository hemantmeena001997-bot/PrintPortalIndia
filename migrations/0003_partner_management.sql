-- PrintPortalIndia: retailer/distributor partner management foundation
-- Partner accounts are linked to verified customer logins. Only a separately
-- authenticated admin workflow may create, suspend, or reassign partner profiles.
-- No commission, margin, or credit-limit values are assumed in this migration.
CREATE TABLE IF NOT EXISTS partner_profiles (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL UNIQUE REFERENCES customers(id) ON DELETE RESTRICT,
  partner_type TEXT NOT NULL CHECK(partner_type IN ('distributor','retailer')),
  parent_partner_id TEXT REFERENCES partner_profiles(id) ON DELETE RESTRICT,
  business_name TEXT NOT NULL,
  contact_person TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','active','suspended','closed')),
  created_by_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(parent_partner_id IS NULL OR parent_partner_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_partner_profiles_parent
  ON partner_profiles(parent_partner_id, status);
CREATE INDEX IF NOT EXISTS idx_partner_profiles_type_status
  ON partner_profiles(partner_type, status);

CREATE TABLE IF NOT EXISTS partner_audit_log (
  id TEXT PRIMARY KEY,
  actor_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  partner_id TEXT REFERENCES partner_profiles(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK(action IN (
    'created','activated','suspended','reopened','updated','parent_changed','closed'
  )),
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_partner_audit_partner_time
  ON partner_audit_log(partner_id, created_at);
