-- Registration OTP challenges. Never store the OTP itself or identity documents.
CREATE TABLE IF NOT EXISTS registration_otp_challenges (
  id TEXT PRIMARY KEY,
  challenge_hash TEXT NOT NULL UNIQUE,
  mobile TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  provider_request_id TEXT UNIQUE,
  send_attempt INTEGER NOT NULL DEFAULT 1 CHECK(send_attempt IN (0,1)),
  status TEXT NOT NULL CHECK(status IN ('sending','pending','verified','consumed','expired','failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  verified_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_reg_otp_mobile_created ON registration_otp_challenges(mobile, created_at);
CREATE INDEX IF NOT EXISTS idx_reg_otp_ip_created ON registration_otp_challenges(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_reg_otp_status_expiry ON registration_otp_challenges(status, expires_at);
