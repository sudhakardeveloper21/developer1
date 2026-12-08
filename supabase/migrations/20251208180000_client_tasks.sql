-- Client portal tasks (additive; orders remain source of truth for production pipeline)

CREATE TYPE client_task_kind AS ENUM ('one_off', 'monthly_pack');

CREATE TYPE client_task_status AS ENUM (
  'submitted',
  'under_review',
  'brief_complete',
  'brief_checked',
  'queued',
  'in_production',
  'quality_check',
  'awaiting_approval',
  'delivered',
  'completed',
  'revision_requested'
);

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

CREATE TABLE client_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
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

CREATE INDEX idx_client_tasks_client ON client_tasks(client_id, created_at DESC);
CREATE INDEX idx_client_tasks_order ON client_tasks(order_id);
CREATE INDEX idx_client_tasks_org ON client_tasks(org_id, status);

CREATE TABLE client_task_attachments (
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

CREATE INDEX idx_client_task_attachments_task ON client_task_attachments(task_id);

CREATE TABLE client_task_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES client_tasks(id) ON DELETE CASCADE,
  visibility TEXT NOT NULL DEFAULT 'client' CHECK (visibility IN ('client', 'internal')),
  message TEXT NOT NULL,
  actor_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_client_task_activities_task ON client_task_activities(task_id, created_at DESC);

CREATE TRIGGER trg_client_tasks_updated
  BEFORE UPDATE ON client_tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE client_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_task_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_task_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY client_tasks_staff ON client_tasks FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY client_tasks_client_select ON client_tasks FOR SELECT
  USING (client_id = public.client_id_for_user());

CREATE POLICY client_tasks_client_insert ON client_tasks FOR INSERT
  WITH CHECK (
    client_id = public.client_id_for_user()
    AND org_id = public.user_org_id()
  );

CREATE POLICY client_task_attachments_staff ON client_task_attachments FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY client_task_attachments_client ON client_task_attachments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_attachments.task_id
        AND t.client_id = public.client_id_for_user()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_attachments.task_id
        AND t.client_id = public.client_id_for_user()
    )
  );

CREATE POLICY client_task_activities_staff ON client_task_activities FOR ALL
  USING (org_id = public.user_org_id() AND public.is_internal_staff())
  WITH CHECK (org_id = public.user_org_id() AND public.is_internal_staff());

CREATE POLICY client_task_activities_client_read ON client_task_activities FOR SELECT
  USING (
    visibility = 'client'
    AND EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_activities.task_id
        AND t.client_id = public.client_id_for_user()
    )
  );

CREATE POLICY client_task_activities_client_insert ON client_task_activities FOR INSERT
  WITH CHECK (
    visibility = 'client'
    AND org_id = public.user_org_id()
    AND EXISTS (
      SELECT 1 FROM client_tasks t
      WHERE t.id = client_task_activities.task_id
        AND t.client_id = public.client_id_for_user()
    )
  );

-- Subscriptions / calendar: client read for monthly packs
CREATE POLICY subscriptions_client_read ON subscriptions FOR SELECT
  USING (client_id = public.client_id_for_user());

CREATE POLICY content_calendar_client_read ON content_calendar_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM subscriptions s
      WHERE s.id = content_calendar_items.subscription_id
        AND s.client_id = public.client_id_for_user()
    )
  );