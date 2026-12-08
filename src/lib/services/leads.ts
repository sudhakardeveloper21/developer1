import { createAdminClient } from "@/lib/supabase/admin";
import { calculateTotalPaise } from "@/lib/money";

export async function markLeadWon(leadId: string, orgId: string, actorId: string) {
  const admin = createAdminClient();

  const { data: lead, error } = await admin
    .from("leads")
    .select("*, interested_package_id")
    .eq("id", leadId)
    .eq("org_id", orgId)
    .single();

  if (error || !lead) throw new Error("Lead not found");

  let clientId = lead.client_id as string | null;

  if (!clientId) {
    const { data: client, error: clientErr } = await admin
      .from("clients")
      .insert({
        org_id: orgId,
        business_name: lead.company_name ?? lead.contact_name ?? "New client",
        contact_name: lead.contact_name,
        contact_email: lead.contact_email ?? `${leadId}@placeholder.local`,
        contact_phone: lead.contact_phone,
        account_manager_id: lead.owner_id,
      })
      .select("id")
      .single();
    if (clientErr || !client) throw clientErr ?? new Error("Client create failed");
    clientId = client.id;
  }

  const { data: pkg } = lead.interested_package_id
    ? await admin.from("packages").select("*").eq("id", lead.interested_package_id).single()
    : { data: null };

  const subtotal = pkg?.regular_price_paise ?? lead.estimated_value_paise ?? 0;
  const { data: org } = await admin
    .from("organizations")
    .select("gst_rate_bps")
    .eq("id", orgId)
    .single();
  const { gstPaise, totalPaise } = calculateTotalPaise(subtotal, org?.gst_rate_bps ?? 1800);

  const { data: snapshot, error: snapErr } = await admin
    .from("order_snapshots")
    .insert({
      package_name: pkg?.name ?? "Custom",
      package_code: pkg?.code ?? "custom",
      regular_price_paise: subtotal,
      founding_price_paise: pkg?.founding_price_paise ?? null,
      turnaround_working_days: pkg?.turnaround_working_days ?? 5,
      revision_limit: pkg?.revision_limit ?? 1,
      credit_budget: pkg?.credit_budget ?? null,
      deliverable_config: pkg?.deliverable_config ?? {},
      gst_rate_bps: org?.gst_rate_bps ?? 1800,
    })
    .select("id")
    .single();
  if (snapErr || !snapshot) throw snapErr ?? new Error("Snapshot failed");

  const orderNumber = `CC-${Date.now().toString(36).toUpperCase()}`;
  const { data: order, error: orderErr } = await admin
    .from("orders")
    .insert({
      org_id: orgId,
      order_number: orderNumber,
      client_id: clientId,
      package_id: pkg?.id ?? null,
      snapshot_id: snapshot.id,
      stage: "paid",
      payment_status: "pending",
      lead_id: leadId,
      subtotal_paise: subtotal,
      gst_paise: gstPaise,
      total_paise: totalPaise,
    })
    .select("id")
    .single();
  if (orderErr || !order) throw orderErr ?? new Error("Order create failed");

  await admin.from("briefs").insert({ org_id: orgId, order_id: order.id, status: "draft" });

  await admin
    .from("leads")
    .update({ stage: "won", client_id: clientId, updated_at: new Date().toISOString() })
    .eq("id", leadId);

  await admin.from("activities").insert({
    org_id: orgId,
    actor_id: actorId,
    entity_type: "lead",
    entity_id: leadId,
    action: "lead.won",
    payload: { order_id: order.id, client_id: clientId },
  });

  return { clientId, orderId: order.id };
}