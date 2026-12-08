-- Dev seed: single org + permissions + verified AI Brand Shoot packages
-- Run only in development. Do NOT run in production without review.

INSERT INTO organizations (id, name, legal_name, gstin)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Content Club',
  'Urban Nexus Content Club',
  '29AAAAA0000A1Z5'
) ON CONFLICT DO NOTHING;

INSERT INTO org_working_calendar (org_id)
VALUES ('11111111-1111-1111-1111-111111111111')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role, permission) VALUES
('super_admin', 'org.manage'),
('super_admin', 'team.manage'),
('super_admin', 'packages.manage'),
('super_admin', 'reports.view'),
('studio_manager', 'orders.manage'),
('studio_manager', 'production.manage'),
('studio_manager', 'reports.view'),
('sales_executive', 'leads.manage'),
('sales_executive', 'packages.view'),
('account_manager', 'clients.manage'),
('account_manager', 'briefs.manage'),
('producer', 'orders.assigned'),
('producer', 'deliverables.upload'),
('quality_analyst', 'qa.review'),
('client', 'portal.access')
ON CONFLICT DO NOTHING;

INSERT INTO service_categories (org_id, code, name, sort_order) VALUES
('11111111-1111-1111-1111-111111111111', 'ai_brand_shoots', 'AI Brand Shoots', 1),
('11111111-1111-1111-1111-111111111111', 'creative_subscriptions', 'Creative Subscriptions', 2),
('11111111-1111-1111-1111-111111111111', 'ai_agent_setups', 'AI Agent Setups', 3)
ON CONFLICT DO NOTHING;

INSERT INTO packages (
  org_id, category_id, code, name, description,
  regular_price_paise, turnaround_working_days, revision_limit,
  deliverable_config, is_purchasable, sort_order
)
SELECT
  '11111111-1111-1111-1111-111111111111',
  sc.id,
  v.code,
  v.name,
  v.description,
  v.price,
  v.days,
  v.revisions,
  v.config::jsonb,
  true,
  v.sort_order
FROM (VALUES
  ('spark', 'Spark', '15 AI product & lifestyle images, one 15s video', 1299900, 5, 1,
   '{"images":15,"videos_15s":1}', 1),
  ('signature', 'Signature', '30 images (3 scenes), two 15s videos, one 30s brand film', 3499900, 7, 2,
   '{"images":30,"videos_15s":2,"videos_30s":1}', 2),
  ('campaign', 'Campaign', '80 images, 4 ads x3 hooks, 2 brand films, scripts & copy', 7499900, 10, 2,
   '{"images":80,"ad_sets":4,"hooks_per_ad":3,"brand_films":2}', 3)
) AS v(code, name, description, price, days, revisions, config, sort_order)
JOIN service_categories sc ON sc.org_id = '11111111-1111-1111-1111-111111111111' AND sc.code = 'ai_brand_shoots'
ON CONFLICT DO NOTHING;

INSERT INTO package_addons (org_id, code, name, price_paise, config) VALUES
('11111111-1111-1111-1111-111111111111', 'extra_video_15s', 'Extra 15s product video', 499900, '{"videos_15s":1}'::jsonb)
ON CONFLICT DO NOTHING;

INSERT INTO package_bundles (org_id, code, name, price_paise) VALUES
('11111111-1111-1111-1111-111111111111', 'startup_launch', 'Startup Launch', 5999900),
('11111111-1111-1111-1111-111111111111', 'd2c_growth', 'D2C Growth', 11499900),
('11111111-1111-1111-1111-111111111111', 'manufacturer_lead_starter', 'Manufacturer Lead Starter', 11499900)
ON CONFLICT DO NOTHING;

-- Subscription & agent packages: not purchasable until admin configures prices
INSERT INTO packages (
  org_id, category_id, code, name, regular_price_paise,
  is_subscription, is_purchasable, is_active, turnaround_working_days, revision_limit
)
SELECT
  '11111111-1111-1111-1111-111111111111',
  sc.id,
  'subscription_placeholder',
  'Creative Subscription (configure in admin)',
  0,
  true,
  false,
  false,
  5,
  1
FROM service_categories sc
WHERE sc.org_id = '11111111-1111-1111-1111-111111111111' AND sc.code = 'creative_subscriptions'
ON CONFLICT DO NOTHING;

INSERT INTO brief_form_schemas (org_id, category_code, schema, is_enabled) VALUES
(
  '11111111-1111-1111-1111-111111111111',
  'ai_brand_shoots',
  '{
    "fields": [
      {"key":"business_name","type":"text","label":"Business name","required":true},
      {"key":"business_category","type":"text","label":"Business category","required":true},
      {"key":"product_photos","type":"file","label":"Product photos (3–10)","required":true,"min":3,"max":10},
      {"key":"logo","type":"file","label":"Logo","required":true,"max":1},
      {"key":"creative_impression","type":"textarea","label":"Desired creative impression","required":true},
      {"key":"usage_platforms","type":"multiselect","label":"Intended usage platforms","required":true},
      {"key":"voiceover_preference","type":"select","label":"Video voice-over preference","required":true},
      {"key":"reference_brands","type":"textarea","label":"Reference brands","required":false},
      {"key":"asset_ownership_consent","type":"checkbox","label":"Asset ownership consent","required":true},
      {"key":"ai_content_consent","type":"checkbox","label":"AI-generated content consent","required":true}
    ]
  }'::jsonb,
  true
)
ON CONFLICT DO NOTHING;