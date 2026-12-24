import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/ui";

const SECTIONS = [
  ["assigned", "Newly Assigned"],
  ["in_progress", "In Progress"],
  ["in_production", "In Production"],
  ["rejected", "Rejected — Corrections Required"],
  ["quality_check", "Submitted for Quality Check"],
  ["completed", "Completed"],
] as const;

export function EmployeeTasksPage() {
  const query = useQuery({ queryKey: ["/api/employee/tasks"], queryFn: () => api<{ rows: any[] }>("/api/employee/tasks") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  return (
    <section className="space-y-6">
      <PageHeader title="Tasks" description="Open assigned work, start production and submit completed files for Admin quality check." />
      {SECTIONS.map(([status, label]) => {
        const items = rows.filter((row) => row.status === status || (status === "assigned" && row.status === "submitted") || (status === "quality_check" && row.status === "review") || (status === "completed" && ["approved", "submitted_to_client"].includes(row.status)));
        return (
          <Card key={status}>
            <h2 className="text-sm font-semibold">{label}</h2>
            {items.length === 0 ? <div className="mt-3"><EmptyState title="No tasks" message={`No tasks in ${label.toLowerCase()}.`} /></div> : (
              <ul className="mt-3 space-y-3">
                {items.map((row) => (
                  <li key={row.publicId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1DFE2] bg-white p-4">
                    <div>
                      <p className="font-medium text-[#101D30]">{row.title}</p>
                      <p className="mt-1 text-sm text-[#5B6778]">{row.publicId}{row.order?.publicId ? ` · ${row.order.publicId}` : ""}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={row.status} />
                      <Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/employee/tasks/${row.publicId}`}>
                        {["in_production", "rejected"].includes(row.status) ? "Submit task" : "Open task"}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </section>
  );
}
