ALTER TABLE video_scenarios ADD COLUMN status TEXT DEFAULT 'draft';
ALTER TABLE video_scenarios ADD COLUMN metricool_blog_id TEXT;
ALTER TABLE video_scenarios ADD COLUMN networks_json TEXT;
