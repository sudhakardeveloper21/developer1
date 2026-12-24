import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatDate, formatINR } from "../../lib/format";
import { useToast } from "../../components/Toast";

export function SubscriptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["admin-subscription", id],
    queryFn: () => api<{ row: any }>(`/api/admin/subscriptions/${id}`),
    enabled: Boolean(id),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const orders = row.orders || [];

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    const created = await api<{ publicId: string }>("/api/admin/orders", {
      method: "POST",
      body: JSON.stringify({
        clientId: row.client?.publicId,
        packageSlug: row.package?.slug,
        title: form.get("title"),
        requirements: form.get("requirements"),
      }),
    });
    toast("Order added to this package.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-subscription", id] });
    if (created.publicId) navigate(`/admin/orders/${created.publicId}`);
  }

  return (
    <section className="space-y-6">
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
        <p className="mt-4 text-sm text-[#5B6778]">Clients can request revisions 2 times only on each order in this package.</p>
        {row.client?.publicId ? <Link className="mt-6 inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`../clients/${row.client.publicId}`}>Open client</Link> : null}
        <ul className="mt-6 space-y-2 text-sm">
          {(row.payments || []).map((payment: any) => (
            <li key={payment.publicId}>{payment.publicId} · {formatINR(payment.amount)} · {payment.status}</li>
          ))}
        </ul>
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Orders in this package</h2>
            <p className="mt-1 text-sm text-[#5B6778]">Add more than one order to this client package.</p>
          </div>
          <Button onClick={() => setOpen(true)}>Add order</Button>
        </div>
        {orders.length === 0 ? <p className="mt-3 text-sm text-[#5B6778]">No orders yet.</p> : (
          <ul className="mt-4 space-y-3">
            {orders.map((order: any) => (
              <li key={order.publicId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1DFE2] px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{order.title || order.publicId}</p>
                  <p className="text-xs text-[#5B6778]">{order.publicId} · {String(order.workflowStage || "").replace(/_/g, " ")}</p>
                </div>
                <Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/admin/orders/${order.publicId}`}>Open order</Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <FormModal open={open} title="Add order to this package" onClose={() => setOpen(false)} onSubmit={createOrder} submitLabel="Create order">
        <p className="text-sm text-[#475569]">Clients can request revisions 2 times only on this order.</p>
        <Field label="Order name" required><Input name="title" required placeholder="Order name" /></Field>
        <Field label="Requirements"><Textarea name="requirements" placeholder="Requirements" /></Field>
      </FormModal>
    </section>
  );
}
