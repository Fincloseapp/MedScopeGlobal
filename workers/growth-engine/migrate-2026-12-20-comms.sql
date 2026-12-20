-- Three-step outbox and HTML follow-up. Rebuild keeps existing rows.

ALTER TABLE outbox_drafts ADD COLUMN body_html TEXT;

CREATE TABLE IF NOT EXISTS outbox_drafts_v3 (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  lead_id TEXT NOT NULL,
  step INTEGER NOT NULL CHECK (step IN (1, 2, 3)),
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  body_html TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  approved_at TEXT,
  sent_at TEXT,
  sent_on TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO outbox_drafts_v3
  (id, project_id, lead_id, step, subject, body_text, body_html, status, approved_at, sent_at, sent_on, last_error, created_at)
SELECT id, project_id, lead_id, step, subject, body_text, body_html, status, approved_at, sent_at, sent_on, last_error, created_at
FROM outbox_drafts;

DROP TABLE outbox_drafts;
ALTER TABLE outbox_drafts_v3 RENAME TO outbox_drafts;
CREATE INDEX IF NOT EXISTS idx_outbox_project ON outbox_drafts(project_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_outbox_step ON outbox_drafts(project_id, lead_id, step);
