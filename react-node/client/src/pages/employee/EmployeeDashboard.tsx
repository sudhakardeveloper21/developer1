import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { ChartPanel, FunnelChart } from "../../components/ChartPanel";
import { ActivityTimeline } from "../../components/ActivityTimeline";
import { DashboardToolbar, DEFAULT_FILTERS, filtersToQuery } from "../../components/DashboardToolbar";
import { WelcomeBanner } from "../../components/WelcomeBanner";
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, StatusBadge } from "../../components/ui";
import { useSession } from "../../hooks/useSession";

export function EmployeeDashboard() {
  const session = useSession();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const queryString = useMemo(() => filtersToQuery(filters), [filters]);
  const analytics = useQuery({ queryKey: ["employee-analytics", queryString], queryFn: () => api<any>(`/api/employee/analytics?${queryString}`) });
  const dashboard = useQuery({ queryKey: ["employee-dashboard"], queryFn: () => api<any>("/api/employee/dashboard") });
  if (analytics.isLoading || dashboard.isLoading) return <LoadingState />;
  if (analytics.error || !analytics.data) return <ErrorState message={(analytics.error as Error)?.message || "Unable to load dashboard."} onRetry={() => analytics.refetch()} />;
  const role = session.data?.role || "";
  const data = analytics.data;
  const kpis = data.kpis;
  const charts = data.charts;
  const tasks = (dashboard.data?.tasks || []).filter((task: any) => role !== "QUALITY_ANALYST" || ["review", "quality_check"].includes(task.status));
  const summary = role === "STUDIO_MANAGER" ? "Production workload, assignments and review queues for the studio."
    : role === "SALES_EXECUTIVE" ? "Lead pipeline, enquiries and conversion follow-up."
    : role === "ACCOUNT_MANAGER" ? "Assigned clients, renewals and pending approvals."
    : role === "QUALITY_ANALYST" ? "Review queue, approvals and revision requests."
    : "Assigned production work, deadlines and logged effort.";
  const primary = role === "SALES_EXECUTIVE" ? <Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/employee/leads">Add lead</Link>
    : role === "STUDIO_MANAGER" ? <Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/employee/tasks">Create task</Link>
    : role === "QUALITY_ANALYST" ? <Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/employee/production">Open review queue</Link>
    : <Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/employee/tasks">Open my tasks</Link>;
  return (
    <section>
      <WelcomeBanner heading="My Dashboard" name={session.data?.name || "there"} summary={summary} primary={primary} secondary={<Link className="rounded-lg border border-white/30 px-3 py-2 text-sm text-white" to="/employee/orders">View orders</Link>} />
      <DashboardToolbar filters={filters} onChange={setFilters} showEntities={role !== "PRODUCER" && role !== "QUALITY_ANALYST"} />
      {role === "STUDIO_MANAGER" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Active production orders" value={kpis.activeOrders} />
          <MetricCard label="Tasks awaiting assignment" value={kpis.unassignedTasks} />
          <MetricCard label="Work in progress" value={kpis.openTasks} />
          <MetricCard label="Pending quality reviews" value={kpis.pendingReviews} />
          <MetricCard label="Overdue tasks" value={kpis.overdueTasks} />
          <MetricCard label="Completed work" value={kpis.completedReviews} />
        </div>
      ) : null}
      {role === "SALES_EXECUTIVE" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total leads" value={kpis.leads} />
          <MetricCard label="New enquiries" value={kpis.newLeads} />
          <MetricCard label="Qualified leads" value={kpis.qualifiedLeads} />
          <MetricCard label="Won opportunities" value={kpis.wonLeads} />
          <MetricCard label="Conversion rate" value={kpis.conversionRate == null ? "Unavailable" : `${kpis.conversionRate}%`} hint={kpis.conversionRate == null ? "Not enough lead records to calculate conversion." : "Converted leads divided by total leads"} />
          <MetricCard label="Pending applications" value={kpis.pendingRequests} />
        </div>
      ) : null}
      {role === "ACCOUNT_MANAGER" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Assigned clients" value={kpis.clients} />
          <MetricCard label="Active subscriptions" value={kpis.activeSubscriptions} />
          <MetricCard label="Active client orders" value={kpis.activeOrders} />
          <MetricCard label="Pending approvals" value={kpis.pendingReviews} />
          <MetricCard label="Outstanding payments" value={kpis.outstanding} />
        </div>
      ) : null}
      {role === "PRODUCER" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Assigned tasks" value={tasks.length} />
          <MetricCard label="Tasks in production" value={tasks.filter((task: any) => task.status === "in_production").length} />
          <MetricCard label="Completed tasks" value={tasks.filter((task: any) => task.status === "completed").length} />
          <MetricCard label="Logged production hours" value={(kpis.loggedMinutes / 60).toFixed(1)} />
          <MetricCard label="Credits consumed" value={kpis.creditsConsumed} />
          <MetricCard label="Upcoming deadlines" value={kpis.overdueTasks} hint="Overdue assigned tasks" />
        </div>
      ) : null}
      {role === "QUALITY_ANALYST" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Pending reviews" value={kpis.pendingReviews} />
          <MetricCard label="Completed reviews" value={kpis.completedReviews} />
          <MetricCard label="Revision requests" value={kpis.revisionRequests} />
          <MetricCard label="Overdue reviews" value={kpis.overdueReviews} />
          <MetricCard label="Approval rate" value={kpis.approvalRate == null ? "Unavailable" : `${kpis.approvalRate}%`} />
        </div>
      ) : null}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {role === "SALES_EXECUTIVE" ? <FunnelChart title="Sales pipeline funnel" stages={["new", "contacted", "qualified", "converted", "lost"].map((label) => ({ label, value: charts.leadStatus[label] || 0 }))} /> : <ChartPanel title="Production stage distribution" type="doughnut" labels={Object.keys(charts.orderStatus).map((key) => key.replace(/_/g, " "))} values={Object.values(charts.orderStatus)} />}
        {role === "SALES_EXECUTIVE" ? <ChartPanel title="Lead acquisition trend" type="line" labels={charts.leads.labels} values={charts.leads.values} /> : <ChartPanel title="Weekly task completion" type="area" labels={charts.tasksCompleted.labels} values={charts.tasksCompleted.values} />}
        {role === "SALES_EXECUTIVE" ? <ChartPanel title="Lead status distribution" type="doughnut" labels={Object.keys(charts.leadStatus)} values={Object.values(charts.leadStatus)} /> : <ChartPanel title="Task status distribution" type="doughnut" labels={Object.keys(charts.taskStatus).map((key) => key.replace(/_/g, " "))} values={Object.values(charts.taskStatus)} />}
        {role === "ACCOUNT_MANAGER" ? <ChartPanel title="Subscription status distribution" type="doughnut" labels={Object.keys(charts.subscriptionStatus)} values={Object.values(charts.subscriptionStatus)} /> : <ChartPanel title="Employee workload" type="horizontalBar" labels={charts.workload.map((row: any) => row.label)} values={charts.workload.map((row: any) => row.open)} />}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold">{role === "QUALITY_ANALYST" ? "Priority review queue" : role === "PRODUCER" ? "Today's work" : "Priority work"}</h2>
          {tasks.length === 0 ? <div className="mt-4"><EmptyState title="No tasks" message="Assigned work will appear here." /></div> : (
            <ul className="mt-4 space-y-3">{tasks.slice(0, 8).map((task: any) => <li key={task.publicId} className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] px-3 py-3"><Link className="text-sm font-medium text-[#163C6D]" to={`/employee/tasks/${task.publicId}`}>{task.title}</Link><StatusBadge value={task.status} /></li>)}</ul>
          )}
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">{role === "SALES_EXECUTIVE" ? "Recent leads" : "Recent activity"}</h2>
          {role === "SALES_EXECUTIVE" ? (
            <ul className="mt-4 space-y-3 text-sm">{(data.lists.recentLeads || []).map((row: any) => <li key={row.publicId} className="flex justify-between gap-3"><Link className="text-[#163C6D]" to={`/employee/leads/${row.publicId}`}>{row.name}</Link><StatusBadge value={row.status} /></li>)}</ul>
          ) : <div className="mt-4"><ActivityTimeline events={data.lists.recentActivity || []} /></div>}
        </Card>
      </div>
    </section>
  );
}
