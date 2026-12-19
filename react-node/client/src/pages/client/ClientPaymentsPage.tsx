import { useQuery } from "@tanstack/react-query";
import { api, download } from "../../api";
import { Button, Card, EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge } from "../../components/ui";
import { formatINR } from "../../lib/format";

export function ClientPaymentsPage() {
  const query = useQuery({ queryKey: ["client-payments"], queryFn: () => api<{ rows: any[] }>("/api/client/payments") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  const billed = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const received = rows.reduce((sum, row) => sum + Number(row.amountReceived || 0), 0);
  return (
    <section>
      <PageHeader title="Payments" description="Manual payment records and invoice downloads. No online payment is taken here." />
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <MetricCard label="Billed" value={formatINR(billed)} />
        <MetricCard label="Received" value={formatINR(received)} />
        <MetricCard label="Outstanding" value={formatINR(Math.max(billed - received, 0))} />
      </div>
      {rows.length === 0 ? <EmptyState title="No payments" message="Manual payment records will appear here." /> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.publicId}>
              <Card className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{row.publicId}</p>
                  <p className="text-sm tabular">{formatINR(row.amount)} · received {formatINR(row.amountReceived)}</p>
                  <StatusBadge value={row.status} />
                </div>
                <Button onClick={() => download(`/api/client/payments/${row.publicId}/invoice`, `${row.publicId}.pdf`)}>Invoice</Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
