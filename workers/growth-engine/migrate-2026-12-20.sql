-- Extra cockpit fields. Safe to re-run only for CREATE TABLE / INDEX.
-- ALTER fails if the column already exists; apply statements one by one.

ALTER TABLE leads ADD COLUMN ico TEXT;
ALTER TABLE leads ADD COLUMN legal_form TEXT;
ALTER TABLE leads ADD COLUMN seat TEXT;
ALTER TABLE projects ADD COLUMN audience TEXT;

CREATE TABLE IF NOT EXISTS video_scenarios (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  article_slug TEXT,
  article_url TEXT,
  topic TEXT,
  style TEXT,
  length_s INTEGER,
  voice TEXT,
  platform TEXT,
  scenario_text TEXT NOT NULL,
  webhook_status TEXT,
  webhook_error TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_video_project ON video_scenarios(project_id, created_at);
