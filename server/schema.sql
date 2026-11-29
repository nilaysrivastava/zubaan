CREATE TABLE IF NOT EXISTS zb_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  preferred_role TEXT NOT NULL CHECK (preferred_role IN ('worker','employer')),
  language TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS zb_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES zb_users(id) ON DELETE CASCADE,
  csrf_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS zb_sessions_user_idx ON zb_sessions(user_id);
CREATE TABLE IF NOT EXISTS zb_promises (
  id TEXT PRIMARY KEY,
  created_by TEXT NOT NULL REFERENCES zb_users(id),
  worker_id TEXT REFERENCES zb_users(id),
  employer_id TEXT REFERENCES zb_users(id),
  payload JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  invite_username TEXT,
  invite_hash TEXT UNIQUE,
  invite_role TEXT,
  invite_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (worker_id IS NULL OR employer_id IS NULL OR worker_id <> employer_id)
);
CREATE INDEX IF NOT EXISTS zb_promises_worker_idx ON zb_promises(worker_id);
CREATE INDEX IF NOT EXISTS zb_promises_employer_idx ON zb_promises(employer_id);
CREATE TABLE IF NOT EXISTS zb_receipts (
 id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, owner_hash TEXT NOT NULL,
 owner_id TEXT, promise_id TEXT, payload JSONB NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS zb_receipts_owner_idx ON zb_receipts(owner_id);
CREATE TABLE IF NOT EXISTS zb_audio (
  promise_id TEXT NOT NULL REFERENCES zb_promises(id) ON DELETE CASCADE,
  clip_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  audio BYTEA NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (promise_id,clip_key)
);
