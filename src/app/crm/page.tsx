import { requireStaff } from "@/lib/auth/session";
import { getDashboardMetrics } from "@/lib/services/dashboard";
import { getOrderPipeline } from "@/lib/services/pipeline";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise } from "@/lib/utils";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { OrderPipelineBoard } from "@/components/dashboard/order-pipeline-board";
import { UpsellQueue, type UpsellRow } from "@/components/dashboard/upsell-queue";
import { Card, CardContent } from "@/components/ui/card";

export default async function CrmDashboardPage() {
  const profile = await requireStaff();
  let metrics = null;
  let pipeline = null;
  let upsellRows: UpsellRow[] = [];

  try {
    metrics = await getDashboardMetrics(profile.orgId);
    pipeline = await getOrderPipeline(profile.orgId);
  } catch {
    metrics = null;
    pipeline = null;
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("upsell_opportunities")
      .select("id, status, clients(business_name), packages(name)")
      .eq("org_id", profile.orgId)
      .eq("status", "open")
      .limit(20);
    upsellRows =
      data?.map((u) => ({
        id: u.id,
        clientName: (u.clients as { business_name?: string } | null)?.business_name ?? "Client",
        currentPlan: "—",
        offer: (u.packages as { name?: string } | null)?.name ?? "Follow-up package",
        revisionsUsed: "—",
        owner: "—",
      })) ?? [];
  } catch {
    upsellRows = [];
  }

  return (
    <div className="space-y-8">
      {!metrics && (
        <Card>
          <CardContent className="py-6 text-sm text-brand-dark/70">
            Connect Supabase to load live KPIs and pipeline. Design follows the Studio CRM artboard
            in <code className="text-xs">docs/</code> — sample PDF numbers are never shown here.
          </CardContent>
        </Card>
      )}

      {metrics && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <KpiCard
            label="Revenue this month"
            value={formatINRFromPaise(metrics.monthlyRevenuePaise)}
            subtitle={
              metrics.mrrPaise > 0
                ? `${formatINRFromPaise(metrics.mrrPaise)} recurring`
                : "Ex-GST billable Razorpay captures only"
            }
          />
          <KpiCard
            label="Gross margin"
            value={`${metrics.grossMarginPct}%`}
            subtitle="Target ≥ 55% (configurable)"
          />
          <KpiCard
            label="Studio hours booked"
            value={`${metrics.studioCapacityPct}%`}
            subtitle="Capacity vs configured studio hours"
          />
          <KpiCard
            label="Higgsfield credits"
            value={String(metrics.aiCreditsConsumed)}
            subtitle="Month consumption vs package budgets"
          />
          <KpiCard
            label="Active clients"
            value={String(metrics.activeClients)}
            subtitle={`${metrics.pendingBriefs} briefs pending · ${metrics.overdueOrders} overdue`}
          />
        </div>
      )}

      {pipeline && <OrderPipelineBoard pipeline={pipeline} />}
      <UpsellQueue rows={upsellRows} />
    </div>
  );
}