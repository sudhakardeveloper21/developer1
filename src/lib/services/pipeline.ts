import { createAdminClient } from "@/lib/supabase/admin";
import { ORDER_STAGES, type OrderStage } from "@/lib/orders/transitions";

export type PipelineCard = {
  id: string;
  orderNumber: string;
  businessName: string;
  packageLabel: string;
  stage: OrderStage;
  dueDate: string | null;
  flags: string[];
};

const STAGE_COLUMN_LABEL: Partial<Record<OrderStage, string>> = {
  paid: "Paid, brief pending",
  brief_checked: "Brief checked",
  queued: "Queued",
  in_production: "In production",
  quality_check: "Quality check",
  delivered: "Delivered",
  approved: "Approved · upsell",
};

export function columnLabel(stage: OrderStage): string {
  return STAGE_COLUMN_LABEL[stage] ?? stage.replace(/_/g, " ");
}

export async function getOrderPipeline(orgId: string): Promise<Record<OrderStage, PipelineCard[]>> {
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("orders")
    .select(
      "id, order_number, stage, due_date, is_overdue, payment_status, clients(business_name), order_snapshots(package_name, package_code)",
    )
    .eq("org_id", orgId)
    .neq("stage", "approved")
    .order("updated_at", { ascending: false })
    .limit(120);

  const buckets = Object.fromEntries(ORDER_STAGES.map((s) => [s, [] as PipelineCard[]])) as Record<
    OrderStage,
    PipelineCard[]
  >;

  for (const row of rows ?? []) {
    const rawStage = row.stage as OrderStage;
    let stage = rawStage;
    if (stage === "brief_complete") stage = "paid";
    const snap = row.order_snapshots as { package_name?: string; package_code?: string } | null;
    const flags: string[] = [];
    if (row.is_overdue) flags.push("Past due");
    if (stage === "paid" && row.payment_status === "pending") flags.push("Awaiting payment");
    if (stage === "paid" && row.payment_status === "simulated") flags.push("Demo — brief pending");
    if (stage === "paid" && row.payment_status === "captured") flags.push("Brief pending");
    if (rawStage === "brief_complete") flags.push("Brief complete");

    buckets[stage]?.push({
      id: row.id,
      orderNumber: row.order_number,
      businessName: (row.clients as { business_name?: string } | null)?.business_name ?? "Client",
      packageLabel: snap?.package_name ?? snap?.package_code ?? "Package",
      stage,
      dueDate: row.due_date,
      flags,
    });
  }

  const { data: approved } = await admin
    .from("orders")
    .select(
      "id, order_number, due_date, clients(business_name), order_snapshots(package_name, package_code)",
    )
    .eq("org_id", orgId)
    .eq("stage", "approved")
    .order("approved_at", { ascending: false })
    .limit(12);

  for (const row of approved ?? []) {
    const snap = row.order_snapshots as { package_name?: string; package_code?: string } | null;
    buckets.approved.push({
      id: row.id,
      orderNumber: row.order_number,
      businessName: (row.clients as { business_name?: string } | null)?.business_name ?? "Client",
      packageLabel: snap?.package_name ?? "Package",
      stage: "approved",
      dueDate: row.due_date,
      flags: ["Upsell opportunity"],
    });
  }

  return buckets;
}