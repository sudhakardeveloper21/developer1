import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState, LoadingState } from "../../components/ui";
import { formatINR } from "../../lib/format";

export function RequestReceivedPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ["request", id],
    queryFn: () => api<{ id: string; packageName: string; price: number; gst: number }>(`/api/public/subscription-requests/${id}`),
    enabled: Boolean(id),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message="Request not found." />;
  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center px-4">
      <section className="w-full rounded-xl border border-[#E2E8F0] bg-white p-8">
        <h1 className="text-3xl font-semibold text-[#0F172A]">Request received</h1>
        <p className="mt-4 text-sm text-[#475569]">The Content Club team will review your request and contact you. No payment was taken.</p>
        <p className="mt-4 text-sm">Request ID: {query.data.id}</p>
        <p className="text-sm tabular">{query.data.packageName} · {formatINR(query.data.price)} + GST {formatINR(query.data.gst)}</p>
        <Link className="mt-6 inline-flex rounded-lg bg-[#163C6D] px-4 py-2 text-sm font-semibold text-white" to="/">Back to homepage</Link>
      </section>
    </main>
  );
}
