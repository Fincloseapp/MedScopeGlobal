ALTER TABLE leads ADD COLUMN pipeline TEXT;
ALTER TABLE leads ADD COLUMN note TEXT;
ALTER TABLE leads ADD COLUMN contract_value_czk INTEGER;
ALTER TABLE leads ADD COLUMN followup_count INTEGER DEFAULT 0;
ALTER TABLE leads ADD COLUMN closed_reason TEXT;
ALTER TABLE leads ADD COLUMN last_outbound_at TEXT;

CREATE TABLE IF NOT EXISTS thread_messages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  lead_id TEXT,
  direction TEXT NOT NULL,
  subject TEXT,
  body_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
