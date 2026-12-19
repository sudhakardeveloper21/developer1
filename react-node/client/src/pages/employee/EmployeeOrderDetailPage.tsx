import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { WorkflowTracker } from "../../components/WorkflowTracker";

export function EmployeeOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["employee-order", id], queryFn: () => api<any>(`/api/employee/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function logTime(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/orders/${id}/time`, { method: "POST", body: JSON.stringify({ minutes: Number(form.get("minutes")), note: form.get("note") }) });
    setMessage("Time logged.");
    await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
  }

  async function logCredits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/orders/${id}/credits`, { method: "POST", body: JSON.stringify({ credits: Number(form.get("credits")), note: form.get("note") }) });
    setMessage("Credits logged.");
    await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
  }

  async function uploadDeliverable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("orderId", row.publicId);
    await api("/api/employee/deliverables", { method: "POST", body: form });
    setMessage("Deliverable uploaded.");
  }

  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-white p-6">
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title || row.publicId}</h1>
        <p className="mt-2 text-sm">{row.client?.companyName} · {row.packageSnapshotName}</p>
        <div className="mt-4"><WorkflowTracker current={row.lifecycleStage} /></div>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {(query.data.nextStages || []).map((stage: string) => (
            <button key={stage} className="rounded-full border px-4 py-2 text-sm" onClick={async () => {
              await api(`/api/employee/orders/${id}/transition`, { method: "POST", body: JSON.stringify({ toStage: stage }) });
              await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
            }}>{stage.replace(/_/g, " ")}</button>
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <form className="rounded-3xl bg-white p-6" onSubmit={logTime}>
          <h2 className="font-semibold">Time log</h2>
          <input name="minutes" type="number" min={1} required className="mt-3 w-full rounded-xl border px-3 py-2" />
          <input name="note" placeholder="Note" className="mt-3 w-full rounded-xl border px-3 py-2" />
          <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save time</button>
          <ul className="mt-4 space-y-1 text-sm">{(row.timeLogs || []).map((item: any) => <li key={item.id}>{item.minutes} min · {item.note}</li>)}</ul>
        </form>
        <form className="rounded-3xl bg-white p-6" onSubmit={logCredits}>
          <h2 className="font-semibold">Credit log</h2>
          <input name="credits" type="number" min={1} required className="mt-3 w-full rounded-xl border px-3 py-2" />
          <input name="note" placeholder="Note" className="mt-3 w-full rounded-xl border px-3 py-2" />
          <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save credits</button>
          <ul className="mt-4 space-y-1 text-sm">{(row.creditLogs || []).map((item: any) => <li key={item.id}>{item.credits} credits · {item.note}</li>)}</ul>
        </form>
      </div>
      <form className="rounded-3xl bg-white p-6" onSubmit={uploadDeliverable}>
        <h2 className="font-semibold">Upload deliverable</h2>
        <input name="title" required placeholder="Title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="file" type="file" className="mt-3 block" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Upload</button>
      </form>
    </section>
  );
}
