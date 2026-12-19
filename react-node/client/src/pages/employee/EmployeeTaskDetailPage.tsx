import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function EmployeeTaskDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["employee-task", id], queryFn: () => api<any>(`/api/employee/tasks/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function updateStatus(status: string) {
    await api(`/api/employee/tasks/${id}`, { method: "POST", body: JSON.stringify({ status }) });
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  async function comment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/tasks/${id}/comments`, { method: "POST", body: JSON.stringify({ body: form.get("body"), internal: form.get("internal") === "on" }) });
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/tasks/${id}/attachments`, { method: "POST", body: form });
    setMessage("File uploaded.");
  }

  async function logTime(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/orders/${row.order.publicId}/time`, { method: "POST", body: JSON.stringify({ minutes: Number(form.get("minutes")), note: form.get("note") }) });
    setMessage("Time logged.");
  }

  async function logCredits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/orders/${row.order.publicId}/credits`, { method: "POST", body: JSON.stringify({ credits: Number(form.get("credits")), note: form.get("note") }) });
    setMessage("Credits logged.");
  }

  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-white p-6">
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title}</h1>
        <div className="mt-3"><StatusBadge value={row.status} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.description}</p>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {["in_production", "review", "completed"].map((status) => (
            <button key={status} className="rounded-full border px-4 py-2 text-sm" onClick={() => updateStatus(status)}>{status.replace("_", " ")}</button>
          ))}
        </div>
      </div>
      <form className="rounded-3xl bg-white p-6" onSubmit={comment}>
        <h2 className="font-semibold">Task comments</h2>
        <textarea name="body" required className="mt-3 w-full rounded-xl border px-3 py-2" />
        <label className="mt-2 flex gap-2 text-sm"><input name="internal" type="checkbox" /> Internal note</label>
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Add comment</button>
        <ul className="mt-4 space-y-2 text-sm">{(row.comments || []).map((item: any) => <li key={item.id}>{item.body}</li>)}</ul>
      </form>
      <form className="rounded-3xl bg-white p-6" onSubmit={upload}>
        <h2 className="font-semibold">Upload production file</h2>
        <input name="file" type="file" required className="mt-3 block" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Upload</button>
      </form>
      <div className="grid gap-6 lg:grid-cols-2">
        <form className="rounded-3xl bg-white p-6" onSubmit={logTime}>
          <h2 className="font-semibold">Time log</h2>
          <input name="minutes" type="number" min={1} required placeholder="Minutes" className="mt-3 w-full rounded-xl border px-3 py-2" />
          <input name="note" placeholder="Note" className="mt-3 w-full rounded-xl border px-3 py-2" />
          <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save time</button>
        </form>
        <form className="rounded-3xl bg-white p-6" onSubmit={logCredits}>
          <h2 className="font-semibold">Credit log</h2>
          <input name="credits" type="number" min={1} required placeholder="Credits" className="mt-3 w-full rounded-xl border px-3 py-2" />
          <input name="note" placeholder="Note" className="mt-3 w-full rounded-xl border px-3 py-2" />
          <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save credits</button>
        </form>
      </div>
    </section>
  );
}
