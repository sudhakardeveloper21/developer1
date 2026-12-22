import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";
import { useLookup } from "../../hooks/useLookup";
import { Button, CurrencyInput, Field, Input, MetricCard, PageHeader, SearchSelect } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";
import { useToast } from "../../components/Toast";

export function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const clients = useLookup("/api/admin/clients", (row) => row.publicId && row.accountStatus !== "deleted" ? { value: String(row.publicId), label: String(row.companyName || row.name || row.publicId) } : null);
  const payments = useQuery({ queryKey: ["/api/admin/payments"], queryFn: () => api<{ rows: any[] }>("/api/admin/payments") });
  const paymentOptions = (payments.data?.rows || []).map((row) => ({ value: row.publicId, label: `${row.publicId} · ${row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName || ""}`, hint: row.status }));
  const [createOpen, setCreateOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const rows = payments.data?.rows || [];
  const billed = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const received = rows.reduce((sum, row) => sum + Number(row.amountReceived || 0), 0);

  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/payments", {
      method: "POST",
      body: JSON.stringify({ clientId: form.get("clientId"), amount: Number(form.get("amount")), notes: form.get("notes") }),
    });
    toast("Payment record created.");
    setCreateOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
  }

  async function record(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/payments/${form.get("paymentId")}/record`, {
      method: "POST",
      body: JSON.stringify({ amountReceived: Number(form.get("amountReceived")), method: form.get("method"), reference: form.get("reference") }),
    });
    toast("Payment recorded.");
    setRecordOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Payments" description="Manual billing records. No online payment gateway is connected." actions={
        <>
          <Button onClick={() => setCreateOpen(true)}>Create payment</Button>
          <Button variant="secondary" onClick={() => setRecordOpen(true)}>Record Payment</Button>
        </>
      } />
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Total billed" value={formatINR(billed)} />
        <MetricCard label="Total received" value={formatINR(received)} />
        <MetricCard label="Outstanding" value={formatINR(Math.max(billed - received, 0))} />
      </div>
      <FormModal open={createOpen} title="Create payment record" onClose={() => setCreateOpen(false)} onSubmit={create} submitLabel="Create pending payment">
        <SearchSelect name="clientId" label="Client" required options={clients.options} placeholder="Search clients" />
        <Field label="Amount" required><CurrencyInput name="amount" type="number" required placeholder="Amount" /></Field>
        <Field label="Notes"><Input name="notes" placeholder="Notes" /></Field>
      </FormModal>
      <FormModal open={recordOpen} title="Record manual payment" onClose={() => setRecordOpen(false)} onSubmit={record} submitLabel="Record payment">
        <SearchSelect name="paymentId" label="Payment" required options={paymentOptions} placeholder="Search payments" />
        <Field label="Amount received" required><CurrencyInput name="amountReceived" type="number" required placeholder="Amount received" /></Field>
        <Field label="Method"><Input name="method" placeholder="Method" /></Field>
        <Field label="Reference"><Input name="reference" placeholder="Reference" /></Field>
      </FormModal>
      <ResourceListPage nested title="Payment records" endpoint="/api/admin/payments" detailBase={`${workspaceBase()}/payments`} columns={[{ key: "publicId", label: "Payment" }, { key: "clientName", label: "Client" }, { key: "amount", label: "Amount", money: true }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}
