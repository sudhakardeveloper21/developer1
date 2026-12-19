import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";

export function ClientOrdersPage() {
  const queryClient = useQueryClient();
  const packages = useQuery({ queryKey: ["client-packages"], queryFn: () => api<{ rows: any[] }>("/api/client/packages") });
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/client/orders", {
        method: "POST",
        body: JSON.stringify({ subscriptionId: form.get("subscriptionId"), title: form.get("title"), requirements: form.get("requirements") }),
      });
      setMessage("Order request submitted for admin review. No payment was taken.");
      await queryClient.invalidateQueries({ queryKey: ["/api/client/orders"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
    }
  }

  return (
    <section className="space-y-6">
      <form className="rounded-3xl bg-white p-6" onSubmit={submit}>
        <h2 className="text-xl font-semibold text-[#163C6D]">Request an order</h2>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <select name="subscriptionId" required className="mt-3 w-full rounded-xl border px-3 py-2">
          <option value="">Select assigned package</option>
          {(packages.data?.rows || []).map((row) => <option key={row.publicId} value={row.publicId}>{row.packageSnapshotName || row.package?.name}</option>)}
        </select>
        <input name="title" required placeholder="Order title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="requirements" placeholder="Requirements" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Submit order request</button>
      </form>
      <ResourceListPage title="My Orders" endpoint="/api/client/orders" detailBase="/client/orders" columns={[{ key: "publicId", label: "Order" }, { key: "title", label: "Title" }, { key: "lifecycleStage", label: "Stage", status: true }]} />
    </section>
  );
}
