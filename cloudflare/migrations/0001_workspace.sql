-- Apply independently to admin and billing databases. No example or customer data.
CREATE TABLE IF NOT EXISTS workspace_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  last_request TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS workspace_records (
  collection TEXT NOT NULL,
  record_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0),
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  PRIMARY KEY (collection, record_id)
);
CREATE INDEX IF NOT EXISTS workspace_records_order ON workspace_records(collection, position);
CREATE TABLE IF NOT EXISTS command_receipts (
  request_id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  digest TEXT NOT NULL,
  command_type TEXT NOT NULL,
  revision INTEGER NOT NULL UNIQUE,
  result_json TEXT NOT NULL CHECK (json_valid(result_json)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
