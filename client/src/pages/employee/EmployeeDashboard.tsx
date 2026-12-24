import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, StatusBadge } from "../../components/ui";
import { useSession } from "../../hooks/useSession";
import { greetingForDate } from "../../lib/greeting";

const COLUMNS = [
  ["To do", ["submitted", "assigned", "in_progress"]],
  ["In production", ["in_production"]],
  ["Sent for quality check", ["quality_check", "review"]],
  ["Client asked for changes", ["rejected"]],
] as const;

export function EmployeeDashboard() {
  const session = useSession();
  const orders = useQuery({ queryKey: ["/api/employee/orders"], queryFn: () => api<{ rows: any[] }>("/api/employee/orders") });
  const tasks = useQuery({ queryKey: ["/api/employee/tasks"], queryFn: () => api<{ rows: any[] }>("/api/employee/tasks") });
  if (orders.isLoading || tasks.isLoading) return <LoadingState />;
  if (orders.error || tasks.error) return <ErrorState message={((orders.error || tasks.error) as Error).message} />;
  const orderRows = orders.data?.rows || [];
  const taskRows = tasks.data?.rows || [];
  const firstName = (session.data?.firstName || session.data?.name || "there").split(" ")[0];
  return (
    <section>
      <h1 className="text-[28px] font-semibold text-[#101D30]">My work</h1>
      <p className="mt-1 text-sm text-[#5B6778]">{greetingForDate(new Date())}, {firstName}. {orderRows.length} orders assigned to you. Only orders assigned to you are shown.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Assigned orders" value={orderRows.length} />
        <MetricCard label="Sent back by quality check" value={taskRows.filter((row) => row.status === "rejected").length} />
        <MetricCard label="Waiting for quality check" value={taskRows.filter((row) => ["quality_check", "review"].includes(row.status)).length} />
        <MetricCard label="Open tasks" value={taskRows.filter((row) => !["completed", "cancelled"].includes(row.status)).length} />
      </div>
      <h2 className="mt-8 text-lg font-semibold">Assigned work</h2>
      <div className="mt-4 grid gap-4 xl:grid-cols-4">
        {COLUMNS.map(([label, statuses]) => {
          const items = taskRows.filter((row) => (statuses as readonly string[]).includes(row.status));
          return (
            <Card key={label} className="bg-[#F8F9FC]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{label}</h3>
                <span className="text-xs text-[#5B6778]">{items.length}</span>
              </div>
              {items.length === 0 ? <div className="mt-3"><EmptyState title={`No ${label.toLowerCase()}`} message="Assigned work will appear here." /></div> : (
                <ul className="mt-3 space-y-2">{items.map((row) => (
                  <li key={row.publicId} className="rounded-lg border border-[#E1DFE2] bg-white p-3 text-sm">
                    <p className="font-medium text-[#101D30]">{row.title}</p>
                    <p className="mt-1 text-xs text-[#5B6778]">{row.order?.publicId || row.publicId}</p>
                    <div className="mt-2"><StatusBadge value={row.status} /></div>
                    <Link className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/employee/tasks/${row.publicId}`}>
                      {["in_production", "rejected"].includes(row.status) ? "Submit task" : "Open task"}
                    </Link>
                  </li>
                ))}</ul>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}
