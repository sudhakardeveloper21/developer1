-- =============================================================================
-- Content Club CRM — SUPABASE_SETUP.sql
-- Supabase project: frkldkhdfrrbimqkbqja
-- =============================================================================
-- Run once in SQL Editor on an EMPTY database.
-- Combines migrations (dependency order):
--   1. 20251208000001_schema.sql   — extensions, enums, tables, indexes, triggers
--   2. 20251208000002_rls.sql      — helper functions, RLS policies
--   3. 20251208000003_seed.sql     — org, roles, packages, addons
--   4. supabase/sql/04_storage_and_demo_function.sql — storage + service-role helper
-- Does NOT DROP or truncate existing data; aborts if organizations table exists.
-- Super Admin: run SUPER_ADMIN_SETUP.sql after this script.
-- Website demo checkout: set PAYMENT_MODE=demo on Vercel (no SQL required for orders).
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'organizations'
  ) THEN
    RAISE EXCEPTION 'Setup aborted: public.organizations already exists.';
  END IF;
END $$;

-- Content Club CRM v1.0 — core schema
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
CREATE TYPE app_role AS ENUM (
  'super_admin',
  'studio_manager',
  'sales_executive',
  'account_manager',
  'producer',
  'quality_analyst',
  'client'
);

CREATE TYPE lead_stage AS ENUM (
  'new',
  'contacted',
  'replied',
  'call_booked',
  'price_sent',
  'won',
  'not_now'
);

CREATE TYPE order_stage AS ENUM (
  'paid',
  'brief_complete',
  'brief_checked',
  'queued',
  'in_production',
  'quality_check',
  'delivered',
  'approved'
);

CREATE TYPE payment_status AS ENUM (
  'pending',
  'authorized',
  'captured',
  'simulated',
  'failed',
  'refunded'
);

CREATE TYPE payment_mode AS ENUM ('razorpay', 'demo', 'manual');

CREATE TYPE subscription_status AS ENUM (
  'trialing',
  'active',
  'past_due',
  'cancelled',
  'paused'
);

CREATE TYPE notification_channel AS ENUM ('in_app', 'email', 'whatsapp');
CREATE TYPE notification_status AS ENUM ('pending', 'sent', 'failed', 'skipped');

-- Organizations (single-org v1, tenant-ready)
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  legal_name TEXT,
  gstin TEXT,
  tagline TEXT DEFAULT 'AI RUNS FAST. HUMANS RUN DEEP.',
  primary_color TEXT DEFAULT '#163C6D',
  logo_url TEXT,
  labour_cost_paise_per_hour INTEGER NOT NULL DEFAULT 45000,
  ai_credit_cost_paise INTEGER NOT NULL DEFAULT 450,
  gst_rate_bps INTEGER NOT NULL DEFAULT 1800,
  revision_addon_price_paise INTEGER,
  studio_hours_per_day NUMERIC(4,2) NOT NULL DEFAULT 8,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE org_working_calendar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  working_weekdays INTEGER[] NOT NULL DEFAULT ARRAY[1,2,3,4,5],
  holiday_dates DATE[] NOT NULL DEFAULT '{}',
  UNIQUE (org_id)
);

CREATE TABLE app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, key)
);

-- Profiles extend auth.users
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  role app_role NOT NULL,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  invited_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, email)
);

CREATE TABLE staff_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role app_role NOT NULL,
  invited_by UUID REFERENCES users(id),
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, email)
);

CREATE TABLE role_permissions (
  role app_role NOT NULL,
  permission TEXT NOT NULL,
  PRIMARY KEY (role, permission)
);

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  business_name TEXT NOT NULL,
  business_category TEXT,
  contact_name TEXT,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  gstin TEXT,
  brand_assets JSONB NOT NULL DEFAULT '{}',
  account_manager_id UUID REFERENCES users(id),
  lifetime_value_paise INTEGER NOT NULL DEFAULT 0,
  consent_records JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_clients_org ON clients(org_id);
CREATE INDEX idx_clients_user ON clients(user_id);

CREATE TABLE service_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (org_id, code)
);

CREATE TABLE packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES service_categories(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  regular_price_paise INTEGER NOT NULL,
  founding_price_paise INTEGER,
  turnaround_working_days INTEGER NOT NULL DEFAULT 5,
  revision_limit INTEGER NOT NULL DEFAULT 1,
  credit_budget INTEGER,
  deliverable_config JSONB NOT NULL DEFAULT '{}',
  is_subscription BOOLEAN NOT NULL DEFAULT false,
  subscription_config JSONB,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_purchasable BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, code)
);

CREATE TABLE package_bundles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  price_paise INTEGER NOT NULL,
  package_ids UUID[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (org_id, code)
);

CREATE TABLE package_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  price_paise INTEGER NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (org_id, code)
);

CREATE TABLE brief_form_schemas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  category_code TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  schema JSONB NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, category_code, version)
);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  stage lead_stage NOT NULL DEFAULT 'new',
  contact_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  company_name TEXT,
  source TEXT,
  business_segment TEXT,
  interested_package_id UUID REFERENCES packages(id),
  estimated_value_paise INTEGER,
  owner_id UUID REFERENCES users(id),
  follow_up_date DATE,
  lost_reason TEXT,
  notes TEXT,
  client_id UUID REFERENCES clients(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_leads_org_stage ON leads(org_id, stage);
CREATE INDEX idx_leads_owner ON leads(owner_id);
CREATE INDEX idx_leads_follow_up ON leads(follow_up_date);

CREATE TABLE order_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_name TEXT NOT NULL,
  package_code TEXT NOT NULL,
  regular_price_paise INTEGER NOT NULL,
  founding_price_paise INTEGER,
  turnaround_working_days INTEGER NOT NULL,
  revision_limit INTEGER NOT NULL,
  credit_budget INTEGER,
  deliverable_config JSONB NOT NULL,
  gst_rate_bps INTEGER NOT NULL
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  client_id UUID NOT NULL REFERENCES clients(id),
  package_id UUID REFERENCES packages(id),
  snapshot_id UUID NOT NULL REFERENCES order_snapshots(id),
  stage order_stage NOT NULL DEFAULT 'paid',
  payment_status payment_status NOT NULL DEFAULT 'pending',
  payment_mode payment_mode NOT NULL DEFAULT 'razorpay',
  producer_id UUID REFERENCES users(id),
  qa_id UUID REFERENCES users(id),
  account_manager_id UUID REFERENCES users(id),
  due_date DATE,
  brief_completed_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  revisions_used INTEGER NOT NULL DEFAULT 0,
  credit_consumed INTEGER NOT NULL DEFAULT 0,
  subtotal_paise INTEGER NOT NULL DEFAULT 0,
  gst_paise INTEGER NOT NULL DEFAULT 0,
  total_paise INTEGER NOT NULL DEFAULT 0,
  is_overdue BOOLEAN NOT NULL DEFAULT false,
  lead_id UUID REFERENCES leads(id),
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, order_number)
);

CREATE INDEX idx_orders_org_stage ON orders(org_id, stage);
CREATE INDEX idx_orders_client ON orders(client_id);
CREATE INDEX idx_orders_due ON orders(due_date);

CREATE TABLE briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft',
  form_data JSONB NOT NULL DEFAULT '{}',
  submitted_at TIMESTAMPTZ,
  checked_at TIMESTAMPTZ,
  checked_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (order_id)
);

CREATE TABLE deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_path TEXT,
  file_type TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  qa_status TEXT NOT NULL DEFAULT 'pending',
  qa_notes TEXT,
  client_visible BOOLEAN NOT NULL DEFAULT false,
  approved_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_deliverables_order ON deliverables(order_id);

CREATE TABLE revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  deliverable_id UUID REFERENCES deliverables(id),
  requested_by UUID REFERENCES users(id),
  notes TEXT NOT NULL,
  is_paid BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id),
  package_id UUID NOT NULL REFERENCES packages(id),
  status subscription_status NOT NULL DEFAULT 'active',
  razorpay_subscription_id TEXT,
  monthly_price_paise INTEGER NOT NULL,
  renewal_date DATE,
  cancelled_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE content_calendar_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  planned_date DATE NOT NULL,
  content_type TEXT,
  caption TEXT,
  preview_path TEXT,
  approval_status TEXT NOT NULL DEFAULT 'pending',
  client_approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id),
  order_id UUID REFERENCES orders(id),
  subscription_id UUID REFERENCES subscriptions(id),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  status payment_status NOT NULL DEFAULT 'pending',
  payment_mode payment_mode NOT NULL DEFAULT 'razorpay',
  subtotal_paise INTEGER NOT NULL,
  gst_paise INTEGER NOT NULL,
  total_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  invoice_reference TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_payments_razorpay_payment ON payments(razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;

CREATE TABLE credit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  credits INTEGER NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE time_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  minutes INTEGER NOT NULL,
  notes TEXT,
  logged_at DATE NOT NULL DEFAULT (CURRENT_DATE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  assignment_role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (order_id, user_id, assignment_role)
);

CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_activities_entity ON activities(org_id, entity_type, entity_id);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, read_at);

CREATE TABLE notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL,
  recipient TEXT NOT NULL,
  template_key TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  status notification_status NOT NULL DEFAULT 'pending',
  dedupe_key TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, dedupe_key)
);

CREATE TABLE webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, event_id)
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE upsell_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id),
  order_id UUID REFERENCES orders(id),
  suggested_package_id UUID REFERENCES packages(id),
  status TEXT NOT NULL DEFAULT 'open',
  follow_up_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_organizations_updated BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_clients_updated BEFORE UPDATE ON clients FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_packages_updated BEFORE UPDATE ON packages FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_leads_updated BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_briefs_updated BEFORE UPDATE ON briefs FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_deliverables_updated BEFORE UPDATE ON deliverables FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_subscriptions_updated BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- === 20251208000002_rls.sql ===

-- RLS helpers
CREATE OR REPLACE FUNCTION public.current_app_user()
RETURNS users AS $$
  SELECT u.* FROM public.users u WHERE u.id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.user_org_id()
RETURNS UUID AS $$
  SELECT org_id FROM public.users WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.user_role()
RETURNS app_role AS $$
  SELECT role FROM public.users WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_internal_staff()
RETURNS BOOLEAN AS $$
  SELECT role IN (
    'super_admin','studio_manager','sales_executive',
    'account_manager','producer','quality_analyst'
  ) FROM public.users WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.client_id_for_user()
RETURNS UUID AS $$
  SELECT c.id FROM public.clients c WHERE c.user_id = auth.uid() LIMIT 1
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Enable RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_calendar_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_assignments ENABLE ROW LEVEL SECURITY;

-- Organizations: staff read own org
CREATE POLICY org_read ON organizations FOR SELECT
  USING (id = public.user_org_id() AND public.is_internal_staff());

-- Users
CREATE POLICY users_read_org ON users FOR SELECT
  USING (org_id = public.user_org_id() AND (public.is_internal_staff() OR id = auth.uid()));

CREATE POLICY users_update_self ON users FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Clients
CREATE POLICY clients_staff_all ON clients FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY clients_self_read ON clients FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY clients_self_update ON clients FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Packages / categories: public read active via service role storefront; authenticated read
CREATE POLICY categories_read ON service_categories FOR SELECT
  USING (org_id = public.user_org_id());

CREATE POLICY packages_read ON packages FOR SELECT
  USING (org_id = public.user_org_id());

CREATE POLICY packages_admin ON packages FOR ALL
  USING (org_id = public.user_org_id() AND public.user_role() = 'super_admin')
  WITH CHECK (org_id = public.user_org_id() AND public.user_role() = 'super_admin');

-- Leads: sales + admins
CREATE POLICY leads_staff ON leads FOR ALL
  USING (
    org_id = public.user_org_id()
    AND public.user_role() IN ('super_admin','studio_manager','sales_executive')
  )
  WITH CHECK (
    org_id = public.user_org_id()
    AND public.user_role() IN ('super_admin','studio_manager','sales_executive')
  );

-- Orders
CREATE POLICY orders_staff ON orders FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY orders_client_read ON orders FOR SELECT
  USING (client_id = public.client_id_for_user());

-- Briefs
CREATE POLICY briefs_staff ON briefs FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY briefs_client ON briefs FOR ALL
  USING (
    org_id = public.user_org_id()
    AND EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = briefs.order_id AND o.client_id = public.client_id_for_user()
    )
  )
  WITH CHECK (
    org_id = public.user_org_id()
    AND EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = briefs.order_id AND o.client_id = public.client_id_for_user()
    )
  );

-- Deliverables: client sees client_visible only
CREATE POLICY deliverables_staff ON deliverables FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY deliverables_client_read ON deliverables FOR SELECT
  USING (
    client_visible = true
    AND EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = deliverables.order_id AND o.client_id = public.client_id_for_user()
    )
  );

-- Notifications
CREATE POLICY notifications_own ON notifications FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Activities: staff read org
CREATE POLICY activities_staff_read ON activities FOR SELECT
  USING (org_id = public.user_org_id() AND public.is_internal_staff());

-- Payments: staff read org (revenue reports filter billable rows in application code)
CREATE POLICY payments_staff_read ON payments FOR SELECT
  USING (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY payments_client_read ON payments FOR SELECT
  USING (
    client_id = public.client_id_for_user()
  );

-- === 20251208000003_seed.sql ===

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

-- === 04_storage_and_demo_function.sql ===

-- Storage + service-role demo order helper (optional; app uses /api/payments/create-order in demo mode)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'private-uploads',
  'private-uploads',
  false,
  10485760,
  ARRAY[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/quicktime',
    'application/pdf'
  ]::text[]
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY private_uploads_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-uploads'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (public.is_internal_staff() AND name LIKE 'org/%')
    )
  );

CREATE POLICY private_uploads_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-uploads'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (public.is_internal_staff() AND name LIKE 'org/%')
    )
  );

CREATE POLICY private_uploads_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'private-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'private-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY private_uploads_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'private-uploads'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (public.is_internal_staff() AND name LIKE 'org/%')
    )
  );

CREATE OR REPLACE FUNCTION public.create_demo_checkout_order(
  p_org_id UUID,
  p_package_code TEXT,
  p_client_id UUID,
  p_extra_video BOOLEAN DEFAULT false
)
RETURNS TABLE (
  out_order_id UUID,
  out_order_number TEXT,
  out_total_paise INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pkg public.packages%ROWTYPE;
  v_org public.organizations%ROWTYPE;
  v_client public.clients%ROWTYPE;
  v_addon public.package_addons%ROWTYPE;
  v_snapshot_id UUID;
  v_subtotal INTEGER;
  v_gst INTEGER;
  v_total INTEGER;
  v_order_number TEXT;
  v_order_id UUID;
  v_gst_bps INTEGER;
  v_dedupe TEXT;
BEGIN
  IF p_org_id IS NULL OR p_package_code IS NULL OR p_client_id IS NULL THEN
    RAISE EXCEPTION 'org_id, package_code and client_id are required';
  END IF;

  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization % not found', p_org_id;
  END IF;

  SELECT * INTO v_client FROM public.clients WHERE id = p_client_id AND org_id = p_org_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Client % does not belong to org %', p_client_id, p_org_id;
  END IF;

  SELECT * INTO v_pkg FROM public.packages
  WHERE org_id = p_org_id AND code = p_package_code AND is_purchasable = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Package % not purchasable in org %', p_package_code, p_org_id;
  END IF;

  v_subtotal := v_pkg.regular_price_paise;
  IF p_extra_video THEN
    SELECT * INTO v_addon FROM public.package_addons
    WHERE org_id = p_org_id AND code = 'extra_video_15s' AND is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Add-on extra_video_15s not available';
    END IF;
    v_subtotal := v_subtotal + v_addon.price_paise;
  END IF;

  v_gst_bps := COALESCE(v_org.gst_rate_bps, 1800);
  v_gst := round((v_subtotal::numeric * v_gst_bps) / 10000);
  v_total := v_subtotal + v_gst;

  v_dedupe := encode(
    digest(
      p_org_id::text || ':' || p_client_id::text || ':' || p_package_code || ':' || (CASE WHEN p_extra_video THEN '1' ELSE '0' END),
      'sha256'
    ),
    'hex'
  );
  v_dedupe := substr(v_dedupe, 1, 32);

  SELECT o.id, o.order_number, o.total_paise
  INTO v_order_id, v_order_number, v_total
  FROM public.orders o
  WHERE o.client_id = p_client_id
    AND o.payment_mode = 'demo'
    AND o.metadata->>'idempotency_key' = v_dedupe
  LIMIT 1;

  IF v_order_id IS NOT NULL THEN
    out_order_id := v_order_id;
    out_order_number := v_order_number;
    out_total_paise := v_total;
    RETURN NEXT;
    RETURN;
  END IF;

  INSERT INTO public.order_snapshots (
    package_name, package_code, regular_price_paise, founding_price_paise,
    turnaround_working_days, revision_limit, credit_budget, deliverable_config, gst_rate_bps
  ) VALUES (
    v_pkg.name, v_pkg.code, v_subtotal, v_pkg.founding_price_paise,
    v_pkg.turnaround_working_days, v_pkg.revision_limit, v_pkg.credit_budget,
    v_pkg.deliverable_config, v_gst_bps
  ) RETURNING id INTO v_snapshot_id;

  v_order_number := 'CC-DEMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO public.orders (
    org_id, order_number, client_id, package_id, snapshot_id,
    stage, payment_status, payment_mode,
    subtotal_paise, gst_paise, total_paise, metadata
  ) VALUES (
    p_org_id, v_order_number, p_client_id, v_pkg.id, v_snapshot_id,
    'paid', 'simulated', 'demo',
    v_subtotal, v_gst, v_total,
    jsonb_build_object('source', 'sql_demo', 'idempotency_key', v_dedupe, 'extra_video', p_extra_video)
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.payments (
    org_id, client_id, order_id, status, payment_mode,
    subtotal_paise, gst_paise, total_paise, paid_at, metadata
  ) VALUES (
    p_org_id, p_client_id, v_order_id, 'simulated', 'demo',
    v_subtotal, v_gst, v_total, NULL,
    jsonb_build_object('billable', false)
  );

  INSERT INTO public.briefs (org_id, order_id, status)
  VALUES (p_org_id, v_order_id, 'draft');

  out_order_id := v_order_id;
  out_order_number := v_order_number;
  out_total_paise := v_total;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.create_demo_checkout_order(UUID, TEXT, UUID, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_demo_checkout_order(UUID, TEXT, UUID, BOOLEAN) FROM anon;
REVOKE ALL ON FUNCTION public.create_demo_checkout_order(UUID, TEXT, UUID, BOOLEAN) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.create_demo_checkout_order(UUID, TEXT, UUID, BOOLEAN) TO service_role;

COMMENT ON FUNCTION public.create_demo_checkout_order IS
  'Service-role only. Creates simulated demo order (not billable). Prefer website /api/payments/create-order when PAYMENT_MODE=demo.';
