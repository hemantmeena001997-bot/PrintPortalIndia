-- PrintPortalIndia: administrator role and service-fee policy
-- Admin portal service fees are always zero. External/provider and physical costs are separate.
-- Admin role must only be granted through a trusted, authenticated operator process.
ALTER TABLE customers ADD COLUMN role TEXT NOT NULL DEFAULT 'customer'
  CHECK(role IN ('customer','admin'));

CREATE TABLE IF NOT EXISTS service_catalog (
  service_code TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  customer_portal_fee_paise INTEGER,
  admin_portal_fee_paise INTEGER NOT NULL DEFAULT 0 CHECK(admin_portal_fee_paise = 0),
  external_cost_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO service_catalog
  (service_code, display_name, admin_portal_fee_paise, external_cost_note)
VALUES
  ('pan','PAN Card Services',0,'Government/provider fees may apply.'),
  ('aadhaar','Aadhaar Services',0,'UIDAI or authorized provider fees may apply.'),
  ('vehicle','Vehicle Services',0,'Government/Parivahan fees may apply.'),
  ('ration','Ration Services',0,'Government fees, if any, are separate.'),
  ('voter','Voter Services',0,'Government fees, if any, are separate.'),
  ('farmer','Farmer Services',0,'Government/provider fees may apply.'),
  ('e-shram','e-Shram Services',0,'Government/provider fees may apply.'),
  ('udyam','Udyam Services',0,'Government/provider fees may apply.'),
  ('samagra','Samagra Services',0,'Government/provider fees may apply.'),
  ('abha','ABHA Services',0,'Authorized provider fees, if any, are separate.'),
  ('gst','GST Services',0,'Government/professional fees may apply.'),
  ('family-id','Family ID Services',0,'Government/provider fees may apply.'),
  ('other','Other Services',0,'External/provider fees may apply.');
