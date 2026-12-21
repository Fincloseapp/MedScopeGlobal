-- Expand social_drafts kinds for burnorwish channels.
-- Apply after schema rebuild in the worker, or run the worker once so ensureSchema rebuilds the CHECK.

INSERT OR IGNORE INTO projects (
  id, name, domain, outreach_from, reply_to, tone_and_offer_prompt, pricing_tiers_json, daily_limit, warmup_start_date, audience
) VALUES (
  'burnorwish',
  'Burn or Wish',
  'burnorwish.com',
  'Burn or Wish <hello@burnorwish.com>',
  'support@burnorwish.com',
  'English 50:50 content: Burn the Pain or Past, and Plant Your Wish. Direct call to burnorwish.com.',
  '[]',
  5,
  '2026-12-21',
  'People releasing pain or planting a wish'
);
