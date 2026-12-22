import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { Card, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/ui";
import { formatDate, formatINR } from "../../lib/format";

export function SubscriptionDetailPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ["admin-subscription", id],
    queryFn: () => api<{ row: any }>(`/api/admin/subscriptions/${id}`),
    enabled: Boolean(id),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  return (
    <Card>
      <PageHeader title={row.packageSnapshotName || row.package?.name || row.publicId} description={`${row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName || row.client?.publicId} · ${row.publicId}`} />
      <StatusBadge value={row.status} />
      <dl className="mt-6 grid gap-3 text-sm md:grid-cols-2">
        <div><dt className="text-xs uppercase text-[#64748B]">Agreed price</dt><dd className="tabular">{formatINR(row.agreedPrice)}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">GST</dt><dd className="tabular">{formatINR(row.gstAmount)}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">Payment status</dt><dd>{row.paymentStatus}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">Billing interval</dt><dd>{row.billingInterval || "Not set"}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">Period start</dt><dd>{formatDate(row.periodStart)}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">Renewal</dt><dd>{formatDate(row.renewalDate)}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">Task allowance</dt><dd>{row.taskAllowance}</dd></div>
        <div><dt className="text-xs uppercase text-[#64748B]">Order allowance</dt><dd>{row.orderAllowance}</dd></div>
      </dl>
      {row.client?.publicId ? <Link className="mt-6 inline-block text-sm text-[#163C6D]" to={`../clients/${row.client.publicId}`}>Open client</Link> : null}
      <ul className="mt-6 space-y-2 text-sm">
        {(row.payments || []).map((payment: any) => (
          <li key={payment.publicId}>{payment.publicId} · {formatINR(payment.amount)} · {payment.status}</li>
        ))}
      </ul>
    </Card>
  );
}
