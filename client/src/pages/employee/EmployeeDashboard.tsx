import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { ChartPanel } from "../../components/ChartPanel";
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
  const data = analytics.data;
  const kpis = data.kpis;
  const charts = data.charts;
  const tasks = dashboard.data?.tasks || [];
  return (
    <section>
      <WelcomeBanner heading="My Dashboard" name={session.data?.name || "there"} summary="Production workload, assignments and review queues for the studio." primary={<Link className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#163C6D]" to="/employee/tasks">Create task</Link>} secondary={<Link className="rounded-lg border border-white/30 px-3 py-2 text-sm text-white" to="/employee/orders">View orders</Link>} />
      <DashboardToolbar filters={filters} onChange={setFilters} showEntities />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Active production orders" value={kpis.activeOrders} />
        <MetricCard label="Tasks awaiting assignment" value={kpis.unassignedTasks} />
        <MetricCard label="Work in progress" value={kpis.openTasks} />
        <MetricCard label="Pending quality reviews" value={kpis.pendingReviews} />
        <MetricCard label="Overdue tasks" value={kpis.overdueTasks} />
        <MetricCard label="Completed work" value={kpis.completedReviews} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ChartPanel title="Production stage distribution" type="doughnut" labels={Object.keys(charts.orderStatus).map((key) => key.replace(/_/g, " "))} values={Object.values(charts.orderStatus)} />
        <ChartPanel title="Weekly task completion" type="area" labels={charts.tasksCompleted.labels} values={charts.tasksCompleted.values} />
        <ChartPanel title="Task status distribution" type="doughnut" labels={Object.keys(charts.taskStatus).map((key) => key.replace(/_/g, " "))} values={Object.values(charts.taskStatus)} />
        <ChartPanel title="Employee workload" type="horizontalBar" labels={charts.workload.map((row: any) => row.label)} values={charts.workload.map((row: any) => row.open)} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold">Priority work</h2>
          {tasks.length === 0 ? <div className="mt-4"><EmptyState title="No tasks" message="Assigned work will appear here." /></div> : (
            <ul className="mt-4 space-y-3">{tasks.slice(0, 8).map((task: any) => <li key={task.publicId} className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] px-3 py-3"><Link className="text-sm font-medium text-[#163C6D]" to={`/employee/tasks/${task.publicId}`}>{task.title}</Link><StatusBadge value={task.status} /></li>)}</ul>
          )}
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Recent activity</h2>
          <div className="mt-4"><ActivityTimeline events={data.lists.recentActivity || []} /></div>
        </Card>
      </div>
    </section>
  );
}
