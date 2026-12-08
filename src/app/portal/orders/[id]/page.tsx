import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { OrderStageTracker } from "@/components/orders/order-stage-tracker";
import { BriefForm } from "@/components/briefs/brand-shoot-brief-form";

export default async function PortalOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", profile.id)
    .single();

  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, stage, payment_status, briefs(id, status, form_data)")
    .eq("id", id)
    .eq("client_id", client?.id ?? "")
    .single();

  if (!order) return <p className="text-sm">Order not found.</p>;

  const brief = Array.isArray(order.briefs) ? order.briefs[0] : order.briefs;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-brand-navy">{order.order_number}</h2>
      <OrderStageTracker current={order.stage} />
      {(order.payment_status === "captured" || order.payment_status === "simulated") && (
        <BriefForm orderId={order.id} initial={brief?.form_data as Record<string, unknown>} />
      )}
    </div>
  );
}