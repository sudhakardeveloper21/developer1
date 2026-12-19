import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function ClientTaskDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["client-task", id], queryFn: () => api<any>(`/api/client/tasks/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function revise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/client/tasks/${id}/revision`, { method: "POST", body: JSON.stringify({ note: form.get("note") }) });
      setMessage("Revision requested.");
      await queryClient.invalidateQueries({ queryKey: ["client-task", id] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Revision failed.");
    }
  }

  return (
    <section className="rounded-3xl bg-white p-6">
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title}</h1>
      <div className="mt-3"><StatusBadge value={row.status} /></div>
      <p className="mt-4 text-sm text-[#475569]">{row.description}</p>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      {query.data.canReview ? (
        <div className="mt-6 space-y-3">
          <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={async () => {
            await api(`/api/client/tasks/${id}/approve`, { method: "POST", body: "{}" });
            await queryClient.invalidateQueries({ queryKey: ["client-task", id] });
          }}>Approve</button>
          <form className="space-y-3" onSubmit={revise}>
            <textarea name="note" required placeholder="Revision comments" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <button className="rounded-full border px-4 py-2 text-sm">Request revision</button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
