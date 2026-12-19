import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { WorkflowTracker } from "../../components/WorkflowTracker";

export function AdminOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["admin-order", id], queryFn: () => api<any>(`/api/admin/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/admin/orders/${id}`, {
        method: "POST",
        body: JSON.stringify({
          title: form.get("title"),
          requirements: form.get("requirements"),
          priority: form.get("priority"),
          lifecycleStage: form.get("lifecycleStage"),
          assignedProducerId: form.get("assignedProducerId") || null,
          assignedAccountManagerId: form.get("assignedAccountManagerId") || null,
        }),
      });
      setMessage("Order updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed.");
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-white p-6">
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title || row.publicId}</h1>
        <p className="mt-2 text-sm">{row.client?.companyName} · {row.packageSnapshotName} · ₹{row.packageSnapshotPrice}</p>
        <div className="mt-4"><WorkflowTracker current={row.lifecycleStage} /></div>
        <p className="mt-4 text-sm">Workflow: {row.workflowStage}</p>
        <p className="mt-2 text-sm">Tasks: {(row.tasks || []).length} · Deliverables: {(row.deliverables || []).length} · Time logs: {(row.timeLogs || []).length} · Credit logs: {(row.creditLogs || []).length}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(query.data.nextStages || []).map((stage: string) => (
            <button key={stage} className="rounded-full border px-4 py-2 text-sm" onClick={async () => {
              await api(`/api/admin/orders/${id}/transition`, { method: "POST", body: JSON.stringify({ toStage: stage }) });
              await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
            }}>{stage.replace(/_/g, " ")}</button>
          ))}
        </div>
      </div>
      <form className="rounded-3xl bg-white p-6" onSubmit={save}>
        <h2 className="font-semibold text-[#163C6D]">Update order</h2>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <input name="title" defaultValue={row.title} className="mt-4 w-full rounded-xl border px-3 py-2" />
        <textarea name="requirements" defaultValue={row.requirements} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <select name="priority" defaultValue={row.priority} className="mt-3 w-full rounded-xl border px-3 py-2">
          {["low", "medium", "high"].map((priority) => <option key={priority}>{priority}</option>)}
        </select>
        <select name="lifecycleStage" defaultValue={row.lifecycleStage} className="mt-3 w-full rounded-xl border px-3 py-2">
          {["requested", "approved_for_work", "paid", "brief_complete", "brief_checked", "queued", "in_production", "qa", "delivered", "approved"].map((stage) => <option key={stage}>{stage}</option>)}
        </select>
        <input name="assignedProducerId" defaultValue={row.assignedProducerId || ""} placeholder="Producer employee ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="assignedAccountManagerId" defaultValue={row.assignedAccountManagerId || ""} placeholder="Account manager employee ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save order</button>
      </form>
    </section>
  );
}
