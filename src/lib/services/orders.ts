import { createAdminClient } from "@/lib/supabase/admin";
import { assertTransition, type OrderStage } from "@/lib/orders/transitions";
import { addWorkingDaysFromIso } from "@/lib/dates/working-days";

export async function transitionOrderStage(
  orderId: string,
  orgId: string,
  to: OrderStage,
  actorId: string,
  extra?: { producerId?: string; qaId?: string },
) {
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("stage, producer_id, qa_id")
    .eq("id", orderId)
    .eq("org_id", orgId)
    .single();

  if (!order) throw new Error("Order not found");
  const from = order.stage as OrderStage;
  assertTransition(from, to);

  if (from === "paid" && to === "brief_complete") {
    const { data: payRow } = await admin
      .from("orders")
      .select("payment_status")
      .eq("id", orderId)
      .single();
    if (
      payRow?.payment_status !== "captured" &&
      payRow?.payment_status !== "simulated"
    ) {
      throw new Error("Payment must be confirmed before brief workflow");
    }
  }

  if (to === "quality_check" && extra?.producerId && extra?.qaId) {
    if (extra.producerId === extra.qaId) {
      throw new Error("Producer cannot be assigned as QA on the same order");
    }
  }

  if (to === "delivered") {
    const { data: pendingQa } = await admin
      .from("deliverables")
      .select("id")
      .eq("order_id", orderId)
      .neq("qa_status", "approved")
      .limit(1);
    if (pendingQa && pendingQa.length > 0) {
      throw new Error("Cannot deliver until all deliverables are QA-approved");
    }
  }

  const patch: Record<string, unknown> = { stage: to };
  if (extra?.producerId) patch.producer_id = extra.producerId;
  if (extra?.qaId) patch.qa_id = extra.qaId;
  if (to === "delivered") patch.delivered_at = new Date().toISOString();
  if (to === "approved") patch.approved_at = new Date().toISOString();

  await admin.from("orders").update(patch).eq("id", orderId);

  await admin.from("activities").insert({
    org_id: orgId,
    actor_id: actorId,
    entity_type: "order",
    entity_id: orderId,
    action: "order.stage",
    payload: { from, to },
  });
}

export async function setBriefSubmitted(orderId: string, orgId: string) {
  const admin = createAdminClient();
  const now = new Date().toISOString();

  await admin
    .from("briefs")
    .update({ status: "submitted", submitted_at: now })
    .eq("order_id", orderId);

  const { data: order } = await admin
    .from("orders")
    .select("snapshot_id")
    .eq("id", orderId)
    .single();

  const { data: snap } = await admin
    .from("order_snapshots")
    .select("turnaround_working_days")
    .eq("id", order?.snapshot_id)
    .single();

  const dueDate = addWorkingDaysFromIso(now.slice(0, 10), snap?.turnaround_working_days ?? 5);

  await admin
    .from("orders")
    .update({
      stage: "brief_complete",
      brief_completed_at: now,
      due_date: dueDate,
    })
    .eq("id", orderId)
    .eq("org_id", orgId);
}

export async function requestRevision(
  orderId: string,
  orgId: string,
  notes: string,
  requestedBy: string,
) {
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("revisions_used, snapshot_id")
    .eq("id", orderId)
    .eq("org_id", orgId)
    .single();
  if (!order) throw new Error("Order not found");

  const { data: snap } = await admin
    .from("order_snapshots")
    .select("revision_limit")
    .eq("id", order.snapshot_id)
    .single();

  if ((order.revisions_used ?? 0) >= (snap?.revision_limit ?? 0)) {
    throw new Error("Revision limit exhausted");
  }

  await admin.from("orders").update({
    revisions_used: (order.revisions_used ?? 0) + 1,
    stage: "in_production",
  }).eq("id", orderId);

  await admin.from("revisions").insert({
    org_id: orgId,
    order_id: orderId,
    requested_by: requestedBy,
    notes,
    status: "open",
  });
}