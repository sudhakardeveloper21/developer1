import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { Card, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/ui";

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
    <Card>
      <PageHeader title={title} />
      <dl className="grid gap-3 md:grid-cols-2">
        {Object.entries(row).filter(([, value]) => ["string", "number", "boolean"].includes(typeof value)).map(([key, value]) => (
          <div key={key}>
            <dt className="text-xs uppercase text-[#64748B]">{key}</dt>
            <dd className="mt-1 text-sm">{key.toLowerCase().includes("status") || key.toLowerCase().includes("stage") ? <StatusBadge value={String(value)} /> : String(value)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
