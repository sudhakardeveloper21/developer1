-- DAY 2 — Apply all pending DB changes (production-safe, idempotent where possible)
-- Order: grants → auth profile helpers → client_tasks → demo bootstrap
-- Run via Supabase SQL Editor or approved MCP/CLI apply.

-- 1) API / service_role table access
GRANT USAGE ON SCHEMA public TO service_role, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO service_role;

-- 2) Self-read users row (OTP / password profile bootstrap)
DROP POLICY IF EXISTS users_read_self ON public.users;
CREATE POLICY users_read_self ON public.users FOR SELECT USING ((SELECT auth.uid()) = id);

GRANT SELECT ON public.users TO authenticated;

-- 3) Client task enums + tables (skip if already applied)
DO $$ BEGIN
  CREATE TYPE client_task_kind AS ENUM ('one_off', 'monthly_pack');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE client_task_status AS ENUM (
    'submitted', 'under_review', 'brief_complete', 'brief_checked', 'queued',
    'in_production', 'quality_check', 'awaiting_approval', 'delivered',
    'completed', 'revision_requested'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE SEQUENCE IF NOT EXISTS client_task_number_seq START 1;

CREATE OR REPLACE FUNCTION public.next_client_task_number()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 'CC-TSK-' || lpad(nextval('client_task_number_seq')::text, 6, '0');
$$;

REVOKE ALL ON FUNCTION public.next_client_task_number() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_client_task_number() TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS client_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
  package_id UUID REFERENCES packages(id) ON DELETE SET NULL,
  task_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  service_name TEXT,
  package_name TEXT,
  category TEXT,
  description TEXT,
  expected_deliverables TEXT,
  creative_direction TEXT,
  priority TEXT NOT NULL DEFAULT 'normal',
  reference_links JSONB NOT NULL DEFAULT '[]',
  status client_task_status NOT NULL DEFAULT 'submitted',
  kind client_task_kind NOT NULL DEFAULT 'one_off',
  revision_limit INTEGER NOT NULL DEFAULT 1,
  revisions_used INTEGER NOT NULL DEFAULT 0,
  producer_label TEXT,
  account_manager_id UUID REFERENCES users(id),
  preferred_delivery_date DATE,
  due_date DATE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE client_tasks ADD COLUMN IF NOT EXISTS package_id UUID REFERENCES packages(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_client_tasks_client ON client_tasks(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_tasks_order ON client_tasks(order_id);
CREATE INDEX IF NOT EXISTS idx_client_tasks_org ON client_tasks(org_id, status);

CREATE TABLE IF NOT EXISTS client_task_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES client_tasks(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT,
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_task_attachments_task ON client_task_attachments(task_id);

CREATE TABLE IF NOT EXISTS client_task_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES client_tasks(id) ON DELETE CASCADE,
  visibility TEXT NOT NULL DEFAULT 'client' CHECK (visibility IN ('client', 'internal')),
  message TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  actor_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_task_activities_task ON client_task_activities(task_id, created_at DESC);

ALTER TABLE client_task_activities ADD COLUMN IF NOT EXISTS previous_status TEXT;
ALTER TABLE client_task_activities ADD COLUMN IF NOT EXISTS new_status TEXT;

DO $$ BEGIN
  CREATE TRIGGER trg_client_tasks_updated
    BEFORE UPDATE ON client_tasks
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE client_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_task_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_task_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS client_tasks_staff ON client_tasks;
CREATE POLICY client_tasks_staff ON client_tasks FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

DROP POLICY IF EXISTS client_tasks_client_select ON client_tasks;
CREATE POLICY client_tasks_client_select ON client_tasks FOR SELECT
  USING (client_id = public.client_id_for_user());

DROP POLICY IF EXISTS client_tasks_client_insert ON client_tasks;
CREATE POLICY client_tasks_client_insert ON client_tasks FOR INSERT
  WITH CHECK (client_id = public.client_id_for_user() AND org_id = public.user_org_id());

DROP POLICY IF EXISTS client_task_attachments_staff ON client_task_attachments;
CREATE POLICY client_task_attachments_staff ON client_task_attachments FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

DROP POLICY IF EXISTS client_task_attachments_client ON client_task_attachments;
CREATE POLICY client_task_attachments_client ON client_task_attachments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_attachments.task_id AND t.client_id = public.client_id_for_user()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_attachments.task_id AND t.client_id = public.client_id_for_user()
    )
  );

DROP POLICY IF EXISTS client_task_activities_staff ON client_task_activities;
CREATE POLICY client_task_activities_staff ON client_task_activities FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

DROP POLICY IF EXISTS client_task_activities_client_read ON client_task_activities;
CREATE POLICY client_task_activities_client_read ON client_task_activities FOR SELECT
  USING (
    visibility = 'client'
    AND EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_activities.task_id AND t.client_id = public.client_id_for_user()
    )
  );

DROP POLICY IF EXISTS client_task_activities_client_insert ON client_task_activities;
CREATE POLICY client_task_activities_client_insert ON client_task_activities FOR INSERT
  WITH CHECK (
    visibility = 'client'
    AND org_id = public.user_org_id()
    AND EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_activities.task_id AND t.client_id = public.client_id_for_user()
    )
  );

DROP POLICY IF EXISTS subscriptions_client_read ON subscriptions;
CREATE POLICY subscriptions_client_read ON subscriptions FOR SELECT
  USING (client_id = public.client_id_for_user());

DROP POLICY IF EXISTS content_calendar_client_read ON content_calendar_items;
CREATE POLICY content_calendar_client_read ON content_calendar_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM subscriptions s
      WHERE s.id = content_calendar_items.subscription_id AND s.client_id = public.client_id_for_user()
    )
  );

-- 4) Demo portal profile + self-link RPC
INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
VALUES (
  '573e5461-29f7-4948-b671-9cee32a5200d',
  '11111111-1111-1111-1111-111111111111',
  'portal.demo@contentclub.in',
  'Demo Portal Client',
  'client',
  true
)
ON CONFLICT (id) DO UPDATE
SET role = 'client', is_active = true, email = EXCLUDED.email, full_name = EXCLUDED.full_name, org_id = EXCLUDED.org_id;

INSERT INTO public.clients (org_id, user_id, business_name, business_category, contact_name, contact_email)
SELECT
  '11111111-1111-1111-1111-111111111111',
  '573e5461-29f7-4948-b671-9cee32a5200d',
  'Demo Bakery Co.',
  'Food & beverage',
  'Demo Client',
  'portal.demo@contentclub.in'
WHERE NOT EXISTS (SELECT 1 FROM public.clients WHERE user_id = '573e5461-29f7-4948-b671-9cee32a5200d');

CREATE OR REPLACE FUNCTION public.link_demo_portal_profile()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := lower(trim(auth.jwt() ->> 'email'));
BEGIN
  IF v_uid IS NULL OR v_email IS DISTINCT FROM 'portal.demo@contentclub.in' THEN
    RAISE EXCEPTION 'Demo profile linking is only available for the portal demo account';
  END IF;

  INSERT INTO public.users (id, org_id, email, full_name, role, is_active)
  VALUES (
    v_uid, '11111111-1111-1111-1111-111111111111',
    'portal.demo@contentclub.in', 'Demo Portal Client', 'client', true
  )
  ON CONFLICT (id) DO UPDATE SET role = 'client', is_active = true, email = EXCLUDED.email, org_id = EXCLUDED.org_id;

  IF NOT EXISTS (SELECT 1 FROM public.clients WHERE user_id = v_uid) THEN
    INSERT INTO public.clients (
      org_id, user_id, business_name, business_category, contact_name, contact_email
    ) VALUES (
      '11111111-1111-1111-1111-111111111111', v_uid,
      'Demo Bakery Co.', 'Food & beverage', 'Demo Client', 'portal.demo@contentclub.in'
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.link_demo_portal_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_demo_portal_profile() TO authenticated;