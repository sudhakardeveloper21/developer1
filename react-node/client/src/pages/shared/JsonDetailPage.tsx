import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function JsonDetailPage({ title, endpoint }: { title: string; endpoint: (id: string) => string }) {
  const { id } = useParams();
  const query = useQuery({
    queryKey: [endpoint(id || ""), id],
    queryFn: () => api<{ row: Record<string, unknown> }>(endpoint(id || "")),
    enabled: Boolean(id),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const row = query.data?.row || {};
  return (
    <section className="rounded-3xl bg-white p-6">
      <h1 className="text-3xl font-semibold text-[#163C6D]">{title}</h1>
      <dl className="mt-6 grid gap-3 md:grid-cols-2">
        {Object.entries(row).filter(([, value]) => ["string", "number", "boolean"].includes(typeof value)).map(([key, value]) => (
          <div key={key}>
            <dt className="text-xs uppercase text-[#475569]">{key}</dt>
            <dd className="mt-1 text-sm">{key.toLowerCase().includes("status") || key.toLowerCase().includes("stage") ? <StatusBadge value={String(value)} /> : String(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
