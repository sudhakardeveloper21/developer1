import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, StatusBadge } from "../../components/ui";

function clientName(row: any) {
  return row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName || "—";
}

function assigneeName(row: any) {
  if (!row.assignedEmployee) return "Unassigned";
  if (row.assignedEmployee.employmentStatus === "deleted" || row.assignedEmployee.user?.deletedAt) return "Deleted";
  return `${row.assignedEmployee.user?.firstName || ""} ${row.assignedEmployee.user?.lastName || ""}`.trim() || "Assigned";
}

function TaskTable({ rows, emptyTitle, emptyMessage }: { rows: any[]; emptyTitle: string; emptyMessage: string }) {
  if (rows.length === 0) return <div className="mt-4"><EmptyState title={emptyTitle} message={emptyMessage} /></div>;
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-[#5B6778]">
          <tr>
            <th className="py-2 pr-3 font-medium">Task</th>
            <th className="py-2 pr-3 font-medium">Client</th>
            <th className="py-2 pr-3 font-medium">Order</th>
            <th className="py-2 pr-3 font-medium">Assignee</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 pr-3 font-medium">Open</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.publicId} className="border-t border-[#E1DFE2]">
              <td className="py-3 pr-3">
                <p className="font-medium text-[#101D30]">{row.title}</p>
                <p className="text-xs text-[#5B6778]">{row.publicId}</p>
              </td>
              <td className="py-3 pr-3">{clientName(row)}</td>
              <td className="py-3 pr-3">{row.order?.publicId || "—"}</td>
              <td className="py-3 pr-3">{assigneeName(row)}</td>
              <td className="py-3 pr-3"><StatusBadge value={row.status} /></td>
              <td className="py-3 pr-3">
                <Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/admin/tasks/${row.publicId}`}>Open task</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminDashboard() {
  const analytics = useQuery({ queryKey: ["admin-analytics"], queryFn: () => api<any>("/api/admin/analytics") });
  const requests = useQuery({ queryKey: ["/api/admin/subscription-requests"], queryFn: () => api<{ rows: any[] }>("/api/admin/subscription-requests") });
  const tasks = useQuery({ queryKey: ["/api/admin/tasks"], queryFn: () => api<{ rows: any[] }>("/api/admin/tasks") });
  if (analytics.isLoading || tasks.isLoading) return <LoadingState />;
  if (analytics.error || !analytics.data) return <ErrorState message={(analytics.error as Error)?.message || "Unable to load today."} onRetry={() => analytics.refetch()} />;
  if (tasks.error) return <ErrorState message={(tasks.error as Error).message} onRetry={() => tasks.refetch()} />;
  const data = analytics.data;
  const kpis = data.kpis;
  const orders = [...(data.lists.attentionOrders || [])].sort((a: any, b: any) => String(a.publicId).localeCompare(String(b.publicId)));
  const pending = (requests.data?.rows || []).filter((row) => row.status === "new").slice(0, 6);
  const taskRows = tasks.data?.rows || [];
  const ongoing = taskRows.filter((row) => !["completed", "cancelled"].includes(row.status));
  const completed = taskRows.filter((row) => row.status === "completed");
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section>
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#6E95D1]">{today}</p>
          <h1 className="mt-2 text-[28px] font-semibold text-[#101D30]">Today's queue</h1>
        </div>
        <Link className="inline-flex h-10 items-center rounded-lg bg-[#163C6D] px-4 text-sm font-medium text-white" to="/admin/orders">New order</Link>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Ongoing tasks" value={ongoing.length} />
        <MetricCard label="Completed tasks" value={completed.length} />
        <MetricCard label="Waiting for quality check" value={kpis.pendingReviews ?? 0} />
        <MetricCard label="Waiting on client approval" value={(data.lists.reviewTasks || []).length} />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Requests to approve" value={kpis.pendingRequests ?? pending.length} />
        <MetricCard label="Briefs overdue" value={kpis.overdueTasks ?? 0} />
        <MetricCard label="Due this week" value={(data.lists.upcomingDeadlines || []).length} />
        <MetricCard label="Past due" value={kpis.overdueTasks ?? 0} />
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Orders, soonest due first</h2>
              <Link className="text-sm text-[#163C6D]" to="/admin/orders">All orders</Link>
            </div>
            {orders.length === 0 ? <div className="mt-4"><EmptyState title="No orders due" message="No orders due this week." /></div> : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-[#5B6778]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Order</th>
                      <th className="py-2 pr-3 font-medium">Client</th>
                      <th className="py-2 pr-3 font-medium">Package</th>
                      <th className="py-2 pr-3 font-medium">Stage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((row: any) => (
                      <tr key={row.publicId} className="border-t border-[#E1DFE2]">
                        <td className="py-3 pr-3"><Link className="font-medium text-[#163C6D]" to={`/admin/orders/${row.publicId}`}>{row.publicId}</Link></td>
                        <td className="py-3 pr-3">{row.clientName || row.title}</td>
                        <td className="py-3 pr-3">{row.packageSnapshotName || "—"}</td>
                        <td className="py-3 pr-3"><StatusBadge value={row.workflowStage} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Ongoing tasks</h2>
              <Link className="text-sm text-[#163C6D]" to="/admin/tasks">All tasks</Link>
            </div>
            <TaskTable rows={ongoing.slice(0, 8)} emptyTitle="No ongoing tasks" emptyMessage="Open work will appear here." />
          </Card>
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Completed tasks</h2>
              <Link className="text-sm text-[#163C6D]" to="/admin/tasks">All tasks</Link>
            </div>
            <TaskTable rows={completed.slice(0, 8)} emptyTitle="No completed tasks" emptyMessage="Finished work will appear here." />
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="text-sm font-semibold">Requests to approve</h2>
            {pending.length === 0 ? <div className="mt-4"><EmptyState title="No requests" message="New enquiries will appear here." /></div> : (
              <ul className="mt-4 space-y-3 text-sm">{pending.map((row) => (
                <li key={row.publicId} className="rounded-lg border border-[#E1DFE2] p-3">
                  <Link className="font-medium text-[#163C6D]" to={`/admin/subscription-requests/${row.publicId}`}>{row.businessName || row.fullName}</Link>
                  <p className="mt-1 text-[#5B6778]">{row.packageName}</p>
                </li>
              ))}</ul>
            )}
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Team hours this week</h2>
            {(data.charts.workload || []).length === 0 ? <div className="mt-4"><EmptyState title="No hours yet" message="Logged hours will appear here." /></div> : (
              <ul className="mt-4 space-y-2 text-sm">{data.charts.workload.map((row: any) => <li key={row.label}>{row.label}: {row.open} open</li>)}</ul>
            )}
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Credits this month</h2>
            <p className="mt-3 text-sm text-[#5B6778]">{kpis.creditsConsumed ?? 0} credits logged</p>
          </Card>
        </div>
      </div>
    </section>
  );
}
