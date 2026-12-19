import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/ui";
import { formatDate, formatINR } from "../../lib/format";

export function ClientPackagePage() {
  const query = useQuery({ queryKey: ["client-packages"], queryFn: () => api<{ rows: any[] }>("/api/client/packages") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  return (
    <section>
      <PageHeader title="My Package" description="Your agreed package, dates and included deliverables." />
      {rows.length === 0 ? <EmptyState title="No package assigned" message="Your account manager will assign a package after approval." /> : (
        <div className="space-y-4">
          {rows.map((row) => (
            <Card key={row.publicId}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">{row.packageSnapshotName || row.package?.name}</h2>
                  <p className="mt-2 text-sm tabular text-[#475569]">Agreed price {formatINR(row.agreedPrice)} · GST {formatINR(row.gstAmount)}</p>
                </div>
                <StatusBadge value={row.status} />
              </div>
              <p className="mt-3 text-sm text-[#475569]">Valid {formatDate(row.periodStart)} to {formatDate(row.renewalDate)}</p>
              <ul className="mt-4 space-y-1 text-sm">
                {(row.package?.deliverables || []).map((line: any) => <li key={line.id}>• {line.text}</li>)}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
