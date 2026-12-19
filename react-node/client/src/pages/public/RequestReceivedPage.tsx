import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";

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
      <section className="w-full rounded-3xl bg-white p-8">
        <h1 className="text-3xl font-semibold text-[#163C6D]">Request received</h1>
        <p className="mt-4 text-sm text-[#475569]">Our team will review your request and contact you. No payment was taken.</p>
        <p className="mt-4 text-sm">Request ID: {query.data.id}</p>
        <p className="text-sm">{query.data.packageName} · ₹{query.data.price.toLocaleString("en-IN")} + GST ₹{query.data.gst.toLocaleString("en-IN")}</p>
        <Link className="mt-6 inline-block rounded-full bg-[#163C6D] px-5 py-2 text-sm font-semibold text-white" to="/">Back to homepage</Link>
      </section>
    </main>
  );
}
