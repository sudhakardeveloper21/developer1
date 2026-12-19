import { useQuery } from "@tanstack/react-query";
import { api, download } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function ClientPaymentsPage() {
  const query = useQuery({ queryKey: ["client-payments"], queryFn: () => api<{ rows: any[] }>("/api/client/payments") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Payments</h1>
      {rows.length === 0 ? <EmptyState title="No payments" message="Manual payment records will appear here." /> : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li key={row.publicId} className="flex items-center justify-between rounded-3xl bg-white p-5">
              <div>
                <p className="font-semibold">{row.publicId}</p>
                <p className="text-sm">₹{row.amount} · received ₹{row.amountReceived}</p>
                <StatusBadge value={row.status} />
              </div>
              <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={() => download(`/api/client/payments/${row.publicId}/invoice`, `${row.publicId}.pdf`)}>Invoice</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
