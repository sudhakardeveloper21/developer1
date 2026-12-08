import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderStageTracker } from "@/components/orders/order-stage-tracker";

export default async function OrderWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "*, clients(business_name), order_snapshots(package_name, revision_limit, turnaround_working_days)",
    )
    .eq("id", id)
    .eq("org_id", profile.orgId)
    .single();

  if (!order) return <p>Order not found</p>;

  const snap = order.order_snapshots as {
    package_name: string;
    revision_limit: number;
    turnaround_working_days: number;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-brand-navy">{order.order_number}</h2>
        <p className="text-sm text-brand-dark/70">
          {order.clients?.business_name} · {snap?.package_name}
        </p>
      </div>
      <OrderStageTracker current={order.stage} />
      <OrderWorkspaceTabs />
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Overview</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p>Payment: {order.payment_status}</p>
            <p>Due: {order.due_date ?? "—"}</p>
            <p>
              Revisions: {order.revisions_used}/{snap?.revision_limit}
            </p>
            <p>Turnaround: {snap?.turnaround_working_days} working days</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function OrderWorkspaceTabs() {
  const tabs = [
    "Overview",
    "Brief",
    "Creative direction",
    "Deliverables",
    "Revisions",
    "Time logs",
    "Credit logs",
    "Quality check",
    "Payments",
    "Activity",
  ];
  return (
    <nav className="flex flex-wrap gap-2">
      {tabs.map((t) => (
        <span
          key={t}
          className="rounded-md border border-brand-border bg-white px-3 py-1 text-xs font-medium"
        >
          {t}
        </span>
      ))}
    </nav>
  );
}