import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function AdminDashboard() {
  const summary = useQuery({ queryKey: ["admin-summary"], queryFn: () => api<any>("/api/admin/summary") });
  const requests = useQuery({ queryKey: ["admin-requests"], queryFn: () => api<{ rows: any[] }>("/api/admin/subscription-requests") });
  if (summary.isLoading || requests.isLoading) return <LoadingState />;
  if (summary.error) return <ErrorState message={(summary.error as Error).message} />;
  const data = summary.data;
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Executive Dashboard</h1>
      <p className="mt-2 text-sm text-[#475569]">Operational overview from your organization data.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <article className="rounded-3xl bg-white p-5">Clients {data.clients}</article>
        <article className="rounded-3xl bg-white p-5">Orders {data.orders}</article>
        <article className="rounded-3xl bg-white p-5">New requests {data.newRequests}</article>
        <article className="rounded-3xl bg-white p-5">Outstanding ₹{data.outstanding}</article>
      </div>
      <section className="mt-6 rounded-3xl bg-white p-6">
        <h2 className="font-semibold">Subscription requests</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {(requests.data?.rows || []).slice(0, 8).map((row) => (
            <li key={row.publicId} className="flex items-center justify-between gap-3">
              <Link to={`/admin/subscription-requests/${row.publicId}`}>{row.publicId} · {row.fullName} · {row.package?.name}</Link>
              <StatusBadge value={row.status} />
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
