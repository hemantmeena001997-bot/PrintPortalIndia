-- Reduce the active catalogue to the single requested Aadhaar-to-PAN service.
-- Historical migrations remain immutable; this forward migration disables all extras.
UPDATE service_catalog
SET enabled = 0,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE service_code <> 'pan-know';

UPDATE service_catalog
SET enabled = 1,
    display_name = 'Aadhaar to PAN Lookup',
    admin_portal_fee_paise = 0,
    external_cost_note = 'Available only after approved Aadhaar-holder verification and an authorized PAN provider are integrated.',
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE service_code = 'pan-know';

INSERT OR IGNORE INTO service_catalog
  (service_code, display_name, enabled, admin_portal_fee_paise, external_cost_note)
VALUES
  ('pan-know','Aadhaar to PAN Lookup',1,0,
   'Available only after approved Aadhaar-holder verification and an authorized PAN provider are integrated.');
