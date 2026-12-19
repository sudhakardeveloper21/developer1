import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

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
    <section className="rounded-3xl bg-white p-6">
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.publicId}</h1>
      <p className="mt-2">{row.client?.companyName || row.client?.publicId} · {row.packageSnapshotName || row.package?.name}</p>
      <div className="mt-3"><StatusBadge value={row.status} /></div>
      <dl className="mt-6 grid gap-3 text-sm md:grid-cols-2">
        <div><dt className="text-xs uppercase text-[#475569]">Agreed price</dt><dd>₹{row.agreedPrice}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">GST</dt><dd>₹{row.gstAmount}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Payment status</dt><dd>{row.paymentStatus}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Billing interval</dt><dd>{row.billingInterval || "Not set"}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Period start</dt><dd>{row.periodStart ? String(row.periodStart).slice(0, 10) : "Not set"}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Renewal</dt><dd>{row.renewalDate ? String(row.renewalDate).slice(0, 10) : "Not set"}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Task allowance</dt><dd>{row.taskAllowance}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Order allowance</dt><dd>{row.orderAllowance}</dd></div>
      </dl>
      {row.client?.publicId ? <Link className="mt-6 inline-block text-sm text-[#163C6D]" to={`../clients/${row.client.publicId}`}>Open client</Link> : null}
      <ul className="mt-6 space-y-2 text-sm">
        {(row.payments || []).map((payment: any) => (
          <li key={payment.publicId}>{payment.publicId} · ₹{payment.amount} · {payment.status}</li>
        ))}
      </ul>
    </section>
  );
}
