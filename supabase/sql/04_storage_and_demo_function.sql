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