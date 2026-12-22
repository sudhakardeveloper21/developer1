import { useQuery } from "@tanstack/react-query";
import { api, download } from "../../api";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/ui";

export function ClientPaymentsPage() {
  const query = useQuery({ queryKey: ["client-payments"], queryFn: () => api<{ rows: any[] }>("/api/client/payments") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  return (
    <section>
      <PageHeader title="Invoices" description={`${rows.length} invoice${rows.length === 1 ? "" : "s"}`} />
      {rows.length === 0 ? <EmptyState title="No invoices" message="Invoices will appear here when they are issued." /> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.publicId}>
              <Card className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{row.publicId}</p>
                  <p className="mt-1 text-sm text-[#5B6778]">{[row.packageSnapshotName, row.orderPublicId].filter(Boolean).join(" · ") || "Package invoice"}</p>
                  <StatusBadge value={row.status} />
                </div>
                <Button onClick={() => download(`/api/client/payments/${row.publicId}/invoice`, `${row.publicId}.pdf`)}>Download invoice</Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
