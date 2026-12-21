import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Briefcase, CheckSquare, CreditCard, Users, Wallet } from "lucide-react";
import { api } from "../../api";
import { ChartPanel } from "../../components/ChartPanel";
import { ActivityTimeline } from "../../components/ActivityTimeline";
import { DashboardToolbar, DEFAULT_FILTERS, filtersToQuery } from "../../components/DashboardToolbar";
import { WelcomeBanner } from "../../components/WelcomeBanner";
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, StatusBadge } from "../../components/ui";
import { formatINR } from "../../lib/format";
import { useSession } from "../../hooks/useSession";

export function AdminDashboard() {
  const session = useSession();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const queryString = useMemo(() => filtersToQuery(filters), [filters]);
  const analytics = useQuery({ queryKey: ["admin-analytics", queryString], queryFn: () => api<any>(`/api/admin/analytics?${queryString}`) });
  if (analytics.isLoading) return <LoadingState />;
  if (analytics.error || !analytics.data) return <ErrorState message={(analytics.error as Error)?.message || "Unable to load dashboard."} onRetry={() => analytics.refetch()} />;
  const data = analytics.data;
  const kpis = data.kpis;
  const charts = data.charts;
  return (
    <section>
      <WelcomeBanner
        heading="Executive Dashboard"
        name={session.data?.name || "there"}
        summary={`${kpis.pendingRequests} subscription requests and ${kpis.openTasks} open tasks need attention in this period.`}
        primary={<Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/admin/clients">Quick Create</Link>}
        secondary={<Link className="rounded-lg border border-white/30 px-3 py-2 text-sm text-white" to="/admin/reports">Export report</Link>}
      />
      <DashboardToolbar filters={filters} onChange={setFilters} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total employees" value={kpis.employees ?? 0} icon={<Users size={16} />} action={<Link className="text-xs font-medium text-[#163C6D]" to="/admin/employees">View employees</Link>} />
        <MetricCard label="Total clients" value={kpis.clients} icon={<Users size={16} />} action={<Link className="text-xs font-medium text-[#163C6D]" to="/admin/clients">View clients</Link>} />
        <MetricCard label="Total departments" value={kpis.departments ?? 0} action={<Link className="text-xs font-medium text-[#163C6D]" to="/admin/departments">View departments</Link>} />
        <MetricCard label="Total employee job roles" value={kpis.jobRoles ?? 0} action={<Link className="text-xs font-medium text-[#163C6D]" to="/admin/job-roles">View job roles</Link>} />
        <MetricCard label="Total orders" value={kpis.orders ?? kpis.activeOrders} change={data.comparisons.orders} sparkline={charts.orders.values} />
        <MetricCard label="Total tasks" value={kpis.tasks ?? kpis.openTasks} icon={<CheckSquare size={16} />} action={<Link className="text-xs font-medium text-[#163C6D]" to="/admin/tasks">View tasks</Link>} />
        <MetricCard label="Pending approvals" value={kpis.pendingReviews} action={<Link className="text-xs font-medium text-[#163C6D]" to="/admin/approvals">Review queue</Link>} />
        <MetricCard label="Active subscriptions" value={kpis.activeSubscriptions} icon={<Briefcase size={16} />} />
        <MetricCard label="Total revenue" value={formatINR(kpis.received)} icon={<Wallet size={16} />} change={data.comparisons.received} />
        <MetricCard label="Outstanding payments" value={formatINR(kpis.outstanding)} />
        <MetricCard label="Billed amount" value={formatINR(kpis.billed)} icon={<CreditCard size={16} />} hint="Sum of authorized payment records" />
        <MetricCard label="Unassigned tasks" value={kpis.unassignedTasks} />
        <MetricCard label="Pending subscription requests" value={kpis.pendingRequests} />
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8"><ChartPanel title="Revenue and collection trend" description="Received amounts from authorized payment records." type="area" labels={charts.collections.labels} values={charts.collections.values} /></div>
        <div className="xl:col-span-4"><ChartPanel title="Order status distribution" type="doughnut" labels={Object.keys(charts.orderStatus).map((key) => key.replace(/_/g, " "))} values={Object.values(charts.orderStatus)} /></div>
        <div className="xl:col-span-6"><ChartPanel title="Monthly billed versus received" type="bar" labels={charts.billed.labels} datasets={[{ label: "Billed", values: charts.billed.values }, { label: "Received", values: charts.received.values }]} /></div>
        <div className="xl:col-span-6"><ChartPanel title="Service performance" type="horizontalBar" labels={Object.keys(charts.services)} values={Object.values(charts.services)} /></div>
        <div className="xl:col-span-6"><ChartPanel title="Subscription trends" type="line" labels={charts.subscriptions.labels} values={charts.subscriptions.values} /></div>
        <div className="xl:col-span-6"><ChartPanel title="Outstanding payments aging" type="bar" labels={Object.keys(charts.aging)} values={Object.values(charts.aging)} /></div>
        <div className="xl:col-span-12"><ChartPanel title="Production workload" type="stackedBar" labels={charts.workload.map((row: any) => row.label)} datasets={[{ label: "Open", values: charts.workload.map((row: any) => row.open) }, { label: "Review", values: charts.workload.map((row: any) => row.review) }, { label: "Completed", values: charts.workload.map((row: any) => row.completed) }]} /></div>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold">Pending subscription applications</h2>
          {(data.lists.pendingApplications || []).length === 0 ? <div className="mt-4"><EmptyState title="No requests" message="New subscription applications will appear here." /></div> : (
            <ul className="mt-4 space-y-3 text-sm">{data.lists.pendingApplications.map((row: any) => <li key={row.publicId} className="flex items-center justify-between gap-3"><Link className="text-[#163C6D]" to={`/admin/subscription-requests/${row.publicId}`}>{row.fullName} · {row.packageName}</Link><StatusBadge value={row.status} /></li>)}</ul>
          )}
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Upcoming deadlines</h2>
          {(data.lists.upcomingDeadlines || []).length === 0 ? <div className="mt-4"><EmptyState title="No tasks yet" message="No tasks yet. Create or assign your first task." /></div> : <ul className="mt-4 space-y-3 text-sm">{(data.lists.upcomingDeadlines || []).map((row: any) => <li key={row.publicId} className="flex justify-between gap-3"><Link className="text-[#163C6D]" to={`/admin/tasks/${row.publicId}`}>{row.title}</Link><StatusBadge value={row.status} /></li>)}</ul>}
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Orders requiring attention</h2>
          {(data.lists.attentionOrders || []).length === 0 ? <div className="mt-4"><EmptyState title="No orders yet" message="No orders yet. Orders will appear here when created." /></div> : <ul className="mt-4 space-y-3 text-sm">{(data.lists.attentionOrders || []).map((row: any) => <li key={row.publicId} className="flex justify-between gap-3"><Link className="text-[#163C6D]" to={`/admin/orders/${row.publicId}`}>{row.title || row.publicId}</Link><StatusBadge value={row.workflowStage} /></li>)}</ul>}
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Recent activity</h2>
          <div className="mt-4"><ActivityTimeline events={data.lists.recentActivity || []} /></div>
        </Card>
      </div>
    </section>
  );
}
