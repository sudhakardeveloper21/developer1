import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, download } from "../../api";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/ui";

export function ClientContractsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["client-contracts"], queryFn: () => api<{ rows: any[] }>("/api/client/contracts") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  return (
    <section>
      <PageHeader title="Contracts" description="Review, download and acknowledge issued contracts." />
      {rows.length === 0 ? <EmptyState title="No contracts" message="Contracts issued to your account will appear here." /> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.publicId}>
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{row.title}</p>
                  <StatusBadge value={row.status} />
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="secondary" onClick={() => download(`/api/client/contracts/${row.publicId}/download`, `${row.publicId}.pdf`)}>Download</Button>
                  <Button onClick={async () => {
                    await api(`/api/client/contracts/${row.publicId}/acknowledge`, { method: "POST", body: "{}" });
                    await queryClient.invalidateQueries({ queryKey: ["client-contracts"] });
                  }}>Acknowledge</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
