import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";

export function ClientTasksPage() {
  const queryClient = useQueryClient();
  const orders = useQuery({ queryKey: ["client-orders"], queryFn: () => api<{ rows: any[] }>("/api/client/orders") });
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/client/tasks", {
        method: "POST",
        body: JSON.stringify({ orderId: form.get("orderId"), title: form.get("title"), description: form.get("description") }),
      });
      setMessage("Task submitted successfully.");
      await queryClient.invalidateQueries({ queryKey: ["/api/client/tasks"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }

  return (
    <section className="space-y-6">
      <form className="rounded-3xl bg-white p-6" onSubmit={submit}>
        <h2 className="text-xl font-semibold text-[#163C6D]">Create a task</h2>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <select name="orderId" required className="mt-3 w-full rounded-xl border px-3 py-2">
          <option value="">Select order</option>
          {(orders.data?.rows || []).map((row) => <option key={row.publicId} value={row.publicId}>{row.publicId} · {row.title}</option>)}
        </select>
        <input name="title" required placeholder="Task title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="description" required placeholder="Description" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Submit task</button>
      </form>
      <ResourceListPage title="My Tasks" endpoint="/api/client/tasks" detailBase="/client/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}
