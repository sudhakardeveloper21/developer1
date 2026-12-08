import { createAdminClient } from "@/lib/supabase/admin";
import { grossMarginPercent } from "@/lib/money";

export type DashboardMetrics = {
  monthlyRevenuePaise: number;
  mrrPaise: number;
  grossMarginPct: number;
  activeClients: number;
  activeOrders: number;
  pendingBriefs: number;
  overdueOrders: number;
  studioCapacityPct: number;
  aiCreditsConsumed: number;
};

export async function getDashboardMetrics(orgId: string): Promise<DashboardMetrics> {
  const admin = createAdminClient();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const { data: payments } = await admin
    .from("payments")
    .select("subtotal_paise, paid_at, status, payment_mode")
    .eq("org_id", orgId)
    .eq("status", "captured")
    .eq("payment_mode", "razorpay")
    .gte("paid_at", monthStart.toISOString());

  const monthlyRevenuePaise =
    payments?.reduce((sum, p) => sum + (p.subtotal_paise ?? 0), 0) ?? 0;

  const { count: activeClients } = await admin
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId);

  const { count: activeOrders } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .neq("stage", "approved");

  const { count: pendingBriefs } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .eq("stage", "paid");

  const { count: overdueOrders } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .eq("is_overdue", true);

  const { data: subs } = await admin
    .from("subscriptions")
    .select("monthly_price_paise")
    .eq("org_id", orgId)
    .eq("status", "active");

  const mrrPaise = subs?.reduce((s, x) => s + (x.monthly_price_paise ?? 0), 0) ?? 0;

  const { data: timeRows } = await admin
    .from("time_logs")
    .select("minutes")
    .eq("org_id", orgId)
    .gte("logged_at", monthStart.toISOString().slice(0, 10));

  const labourMinutes = timeRows?.reduce((s, r) => s + (r.minutes ?? 0), 0) ?? 0;

  const { data: creditRows } = await admin
    .from("credit_logs")
    .select("credits")
    .eq("org_id", orgId)
    .gte("created_at", monthStart.toISOString());

  const aiCreditsConsumed =
    creditRows?.reduce((s, r) => s + Math.abs(r.credits ?? 0), 0) ?? 0;

  const { data: org } = await admin
    .from("organizations")
    .select("labour_cost_paise_per_hour, ai_credit_cost_paise, studio_hours_per_day")
    .eq("id", orgId)
    .single();

  const grossMarginPct = grossMarginPercent(
    monthlyRevenuePaise,
    labourMinutes,
    aiCreditsConsumed,
    org?.labour_cost_paise_per_hour ?? 45000,
    org?.ai_credit_cost_paise ?? 450,
  );

  const { data: timeThisWeek } = await admin
    .from("time_logs")
    .select("minutes")
    .eq("org_id", orgId);

  const bookedMinutes = timeThisWeek?.reduce((s, r) => s + (r.minutes ?? 0), 0) ?? 0;
  const capacityMinutes = Number(org?.studio_hours_per_day ?? 8) * 5 * 60;
  const studioCapacityPct =
    capacityMinutes > 0 ? Math.min(100, Math.round((bookedMinutes / capacityMinutes) * 100)) : 0;

  return {
    monthlyRevenuePaise,
    mrrPaise,
    grossMarginPct,
    activeClients: activeClients ?? 0,
    activeOrders: activeOrders ?? 0,
    pendingBriefs: pendingBriefs ?? 0,
    overdueOrders: overdueOrders ?? 0,
    studioCapacityPct,
    aiCreditsConsumed,
  };
}