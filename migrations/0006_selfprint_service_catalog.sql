-- PrintPortalIndia service catalogue expansion based on the SelfPrint feature audit.
-- Only verified official service destinations are linked in the frontend; this table is
-- an internal catalogue and does not imply private-data/API access.
INSERT OR IGNORE INTO service_catalog
  (service_code, display_name, enabled, admin_portal_fee_paise, external_cost_note)
VALUES
  ('pan-know','PAN / Know Your PAN',1,0,'Use the Income Tax Department or authorized PAN provider workflow.'),
  ('pan-epan','e-PAN Download / Reprint',1,0,'Provider eligibility, OTP and government/provider charges may apply.'),
  ('aadhaar-update','Aadhaar Update & PVC Guidance',1,0,'UIDAI rules and applicable fees apply.'),
  ('aadhaar-bank','Aadhaar Bank Seeding Guidance',1,0,'Use the bank or NPCI-authorized workflow.'),
  ('voter-correction','Voter ID Correction & Download',1,0,'Election Commission rules apply.'),
  ('dl-ll','Driving Licence / Learner Licence',1,0,'Parivahan/state fees may apply.'),
  ('vehicle-rc','Vehicle RC & Status',1,0,'Parivahan/state fees may apply.'),
  ('passport','Passport Services',1,0,'Passport Seva fees and eligibility apply.'),
  ('birth-death','Birth / Death Certificates',1,0,'Use the relevant local registrar portal; fees vary by jurisdiction.'),
  ('ration-card','Ration Card Services',1,0,'State food department rules apply.'),
  ('farmer-registry','Farmer Registry',1,0,'Use the official state/central farmer registry workflow.'),
  ('pm-kisan','PM-KISAN',1,0,'Official eligibility and verification rules apply.'),
  ('land-records','Land Records / Jamabandi',1,0,'State land-record portal fees, if any, apply.'),
  ('jan-aadhaar','Rajasthan Jan Aadhaar',1,0,'Rajasthan government workflow and eligibility apply.'),
  ('rajasthan-emitra','Rajasthan e-Mitra Services',1,0,'e-Mitra authorized service charges may apply.'),
  ('rajasthan-sso','Rajasthan SSO',1,0,'Use the official Rajasthan SSO portal.'),
  ('mp-samagra','MP Samagra ID',1,0,'Madhya Pradesh government workflow applies.'),
  ('mp-edistrict','MP e-District / Lok Seva',1,0,'Madhya Pradesh government workflow and fees apply.'),
  ('mp-land','MP Land Records',1,0,'Use the official MP land-record portal.'),
  ('shram','e-Shram',1,0,'Official eligibility and registration rules apply.'),
  ('abha','ABHA Health ID',1,0,'Use the official ABDM workflow.'),
  ('ayushman','Ayushman Bharat Card',1,0,'Use the authorized beneficiary workflow.'),
  ('gst-registration','GST Registration & Returns',1,0,'Government/professional charges may apply.'),
  ('udyam-registration','Udyam / MSME Registration',1,0,'Use the official Udyam portal; beware of unofficial fees.'),
  ('banking-guidance','Banking / NPCI Guidance',1,0,'Use the account-holding bank or authorized NPCI workflow.'),
  ('utility-bills','Utility Bill Payments',1,0,'Bill amount and payment-provider charges are separate.'),
  ('mobile-recharge','Mobile Recharge',1,0,'Operator price and authorized payment-provider charges apply.');
