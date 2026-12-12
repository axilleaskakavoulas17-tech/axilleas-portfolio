-- Additive only; does not modify existing project data.
CREATE TABLE IF NOT EXISTS axi_owner_credential (
  slot INTEGER PRIMARY KEY CHECK(slot = 1),
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL CHECK(counter >= 0),
  enrolled_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS axi_owner_challenge (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL CHECK(purpose IN ('enroll','login')),
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS axi_owner_challenge_expiry ON axi_owner_challenge(expires_at);
CREATE TABLE IF NOT EXISTS axi_owner_session (
  token_hash TEXT PRIMARY KEY,
  credential_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS axi_owner_session_expiry ON axi_owner_session(expires_at);
CREATE TABLE IF NOT EXISTS axi_owner_rate (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS axi_owner_rate_expiry ON axi_owner_rate(expires_at);
