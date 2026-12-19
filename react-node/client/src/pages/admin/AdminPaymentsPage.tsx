import { FormEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";

export function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/payments", {
        method: "POST",
        body: JSON.stringify({ clientId: form.get("clientId"), amount: Number(form.get("amount")), notes: form.get("notes") }),
      });
      setMessage("Payment record created (pending).");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }

  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/admin/payments/${form.get("paymentId")}/record`, {
        method: "POST",
        body: JSON.stringify({ amountReceived: Number(form.get("amountReceived")), method: form.get("method"), reference: form.get("reference") }),
      });
      setMessage("Payment updated.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Record failed.");
    }
  }

  return (
    <section className="space-y-6">
      {message ? <p className="rounded-xl bg-white px-4 py-3 text-sm">{message}</p> : null}
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create payment record</h2>
        <input name="clientId" required placeholder="Client ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="amount" type="number" required placeholder="Amount" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="notes" placeholder="Notes" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create pending payment</button>
      </form>
      <form className="rounded-3xl bg-white p-6" onSubmit={record}>
        <h2 className="font-semibold text-[#163C6D]">Record manual payment</h2>
        <input name="paymentId" required placeholder="Payment ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="amountReceived" type="number" required placeholder="Amount received" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="method" placeholder="Method" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="reference" placeholder="Reference" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Record payment</button>
      </form>
      <ResourceListPage title="Payments" endpoint="/api/admin/payments" detailBase={`${workspaceBase()}/payments`} columns={[{ key: "publicId", label: "Payment" }, { key: "clientName", label: "Client" }, { key: "amount", label: "Amount" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}
