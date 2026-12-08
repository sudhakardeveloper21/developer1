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