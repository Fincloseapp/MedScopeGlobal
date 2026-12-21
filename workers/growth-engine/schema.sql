-- Multi-tenant growth CRM. Every row is keyed by project_id.
-- Apply: npx wrangler d1 execute growth-crm-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  outreach_from TEXT NOT NULL,
  reply_to TEXT NOT NULL,
  tone_and_offer_prompt TEXT NOT NULL,
  pricing_tiers_json TEXT NOT NULL,
  daily_limit INTEGER NOT NULL DEFAULT 25,
  warmup_start_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  organization TEXT NOT NULL,
  role_target TEXT,
  email TEXT,
  contact_url TEXT,
  segment TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  positive_reply_at TEXT,
  pipeline TEXT,
  note TEXT,
  contract_value_czk INTEGER,
  followup_count INTEGER DEFAULT 0,
  closed_reason TEXT,
  last_outbound_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS outbox_drafts (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  lead_id TEXT NOT NULL REFERENCES leads(id),
  step INTEGER NOT NULL CHECK (step IN (1, 2, 3, 4, 5)),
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

CREATE TABLE IF NOT EXISTS social_drafts (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  article_slug TEXT,
  article_title TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('tiktok', 'linkedin', 'newsletter', 'video', 'reels', 'shorts', 'pinterest', 'x')),
  body_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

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
  status TEXT NOT NULL DEFAULT 'draft',
  metricool_blog_id TEXT,
  networks_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS thread_messages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  lead_id TEXT REFERENCES leads(id),
  direction TEXT NOT NULL,
  subject TEXT,
  body_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  lead_id TEXT REFERENCES leads(id),
  draft_id TEXT,
  from_email TEXT,
  body_text TEXT NOT NULL,
  positive INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_leads_project ON leads(project_id);
CREATE INDEX IF NOT EXISTS idx_outbox_project ON outbox_drafts(project_id, status);
CREATE INDEX IF NOT EXISTS idx_social_project ON social_drafts(project_id, status);
CREATE INDEX IF NOT EXISTS idx_replies_project ON replies(project_id);
CREATE INDEX IF NOT EXISTS idx_video_project ON video_scenarios(project_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_outbox_step ON outbox_drafts(project_id, lead_id, step);
CREATE UNIQUE INDEX IF NOT EXISTS idx_social_article ON social_drafts(project_id, article_slug, kind);
