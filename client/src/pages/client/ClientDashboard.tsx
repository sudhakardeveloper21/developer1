import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { ChartPanel } from "../../components/ChartPanel";
import { ActivityTimeline } from "../../components/ActivityTimeline";
import { DashboardToolbar, DEFAULT_FILTERS, filtersToQuery } from "../../components/DashboardToolbar";
import { PatternPanel } from "../../components/PatternPanel";
import { WelcomeBanner } from "../../components/WelcomeBanner";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, ProgressBar, StatusBadge } from "../../components/ui";
import { formatDate, formatINR } from "../../lib/format";

export function ClientDashboard() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const queryString = useMemo(() => filtersToQuery(filters), [filters]);
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: () => api<any>("/api/client/dashboard") });
  const analytics = useQuery({ queryKey: ["client-analytics", queryString], queryFn: () => api<any>(`/api/client/analytics?${queryString}`) });
  if (query.isLoading || analytics.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Unable to load dashboard."} onRetry={() => query.refetch()} />;
  const data = query.data;
  const charts = analytics.data?.charts;
  const subscription = data.subscription;
  const included = Array.isArray(subscription?.deliverablesSnapshot) ? subscription.deliverablesSnapshot.length : (subscription?.package?.deliverables || []).length;
  const completed = data.completedDeliverables || 0;
  return (
    <section>
      <WelcomeBanner
        name={data.clientName}
        summary={`${data.businessName} · ${data.activeOrders.length} active orders and ${data.pendingApprovals || 0} approvals waiting.`}
        primary={<Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/client/tasks">Add Task</Link>}
        secondary={<Link className="rounded-lg border border-white/30 px-3 py-2 text-sm text-white" to="/client/orders?new=1">Add Order</Link>}
      />
      <DashboardToolbar filters={filters} onChange={setFilters} showEntities={false} />
      <PatternPanel tone="navy" className="mb-6">
        <div className="relative z-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#D6E4F7]">Current package</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">{subscription?.packageSnapshotName || subscription?.package?.name || "No package assigned"}</h2>
          {subscription ? <p className="mt-2 text-sm text-[#E8EEF7]">Agreed price {formatINR(subscription.agreedPrice)} · {formatDate(subscription.periodStart)} to {formatDate(subscription.renewalDate)} · <StatusBadge value={subscription.status} /></p> : null}
          <p className="mt-3 text-sm text-[#E8EEF7]">Included deliverables {included} · completed {completed}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/client/package">View Package</Link>
            <Link className="rounded-lg border border-white/30 px-3 py-2 text-sm" to="/client/deliverables">Review Deliverables</Link>
            <Link className="rounded-lg border border-white/30 px-3 py-2 text-sm" to="/client/explore">Buy More</Link>
          </div>
        </div>
      </PatternPanel>
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Active orders" value={data.activeOrders.length} />
        <MetricCard label="Open tasks" value={data.activeTasks.length} />
        <MetricCard label="Completed deliverables" value={completed} />
        <MetricCard label="Pending approvals" value={data.pendingApprovals || 0} />
        <MetricCard label="Payments received" value={formatINR(data.received)} />
        <MetricCard label="Outstanding balance" value={formatINR(data.outstanding)} />
      </div>
      {charts ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <ChartPanel title="Order completion trend" type="area" labels={charts.orders.labels} values={charts.orders.values} />
          <ChartPanel title="Task status" type="doughnut" labels={Object.keys(charts.taskStatus).map((key) => key.replace(/_/g, " "))} values={Object.values(charts.taskStatus)} />
          <ChartPanel title="Monthly activity" type="line" labels={charts.tasksCompleted.labels} values={charts.tasksCompleted.values} />
          <ChartPanel title="Payment history" type="bar" labels={charts.received.labels} values={charts.received.values} />
        </div>
      ) : null}
      <Card className="mt-6">
        <h2 className="text-sm font-semibold">Deliverable completion progress</h2>
        <div className="mt-3"><ProgressBar value={included ? Math.round((completed / included) * 100) : 0} /></div>
        <p className="mt-2 text-xs text-[#64748B]">{completed} released deliverables of {included || 0} included package items.</p>
      </Card>
      {data.orders?.[0] ? <div className="mt-6"><WorkflowTracker current={data.orders[0].workflowStage || data.orders[0].lifecycleStage} /></div> : null}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold">Active order progress</h2>
          {(data.activeOrders || []).length === 0 ? <div className="mt-4"><EmptyState title="No active orders" message="Requested work will appear here." /></div> : (
            <ul className="mt-3 space-y-2 text-sm">{(data.activeOrders || []).slice(0, 5).map((order: any) => <li key={order.publicId} className="flex justify-between gap-3"><Link className="text-[#163C6D]" to={`/client/orders/${order.publicId}`}>{order.title || order.publicId}</Link><StatusBadge value={order.workflowStage} /></li>)}</ul>
          )}
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Account manager</h2>
          <p className="mt-3 text-sm text-[#475569]">{data.accountManager ? `${data.accountManager.name} · ${data.accountManager.email}` : "Your account manager will appear here when assigned."}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="text-sm font-medium text-[#163C6D]" to="/client/payments">Download invoice</Link>
            <Link className="text-sm font-medium text-[#163C6D]" to="/client/approvals">Review approvals</Link>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="text-sm font-semibold">Recent activity</h2>
          <div className="mt-4"><ActivityTimeline events={(data.notifications || []).map((item: any) => ({ id: item.id, event: item.title, message: item.message, createdAt: item.createdAt }))} /></div>
        </Card>
      </div>
    </section>
  );
}
