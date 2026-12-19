import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function EmployeeDashboard() {
  const query = useQuery({ queryKey: ["employee-dashboard"], queryFn: () => api<any>("/api/employee/dashboard") });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Unable to load dashboard."} />;
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">My Dashboard</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <article className="rounded-3xl bg-white p-5">Open tasks {query.data.open}</article>
        <article className="rounded-3xl bg-white p-5">In review {query.data.review}</article>
      </div>
      <ul className="mt-6 space-y-3">
        {(query.data.tasks || []).map((task: any) => (
          <li key={task.publicId} className="rounded-3xl bg-white p-5">
            <Link to={`/employee/tasks/${task.publicId}`}>{task.publicId} · {task.title}</Link>
            <div className="mt-2"><StatusBadge value={task.status} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
