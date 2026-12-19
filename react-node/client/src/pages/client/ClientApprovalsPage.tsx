import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function ClientApprovalsPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["client-approvals"], queryFn: () => api<{ rows: any[] }>("/api/client/approvals") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];

  async function approve(publicId: string) {
    try {
      await api(`/api/client/tasks/${publicId}/approve`, { method: "POST", body: "{}" });
      setMessage("Task approved.");
      await queryClient.invalidateQueries({ queryKey: ["client-approvals"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Approval failed.");
    }
  }

  async function revise(event: FormEvent<HTMLFormElement>, publicId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/client/tasks/${publicId}/revision`, { method: "POST", body: JSON.stringify({ note: form.get("note") }) });
      setMessage("Revision requested.");
      await queryClient.invalidateQueries({ queryKey: ["client-approvals"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Revision failed.");
    }
  }

  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Approvals</h1>
      <p className="mt-2 text-sm text-[#475569]">Review completed work and approve it or request a revision.</p>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      {rows.length === 0 ? <EmptyState title="No approvals waiting" message="Tasks in review will appear here." /> : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li key={row.publicId} className="rounded-3xl bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <Link to={`/client/tasks/${row.publicId}`} className="font-semibold text-[#163C6D]">{row.publicId} · {row.title}</Link>
                <StatusBadge value={row.status} />
              </div>
              <div className="mt-4 flex flex-col gap-3 md:flex-row">
                <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={() => approve(row.publicId)}>Approve</button>
                <form className="flex flex-1 flex-col gap-2 md:flex-row" onSubmit={(event) => revise(event, row.publicId)}>
                  <input name="note" required placeholder="Revision comments" className="flex-1 rounded-xl border px-3 py-2 text-sm" />
                  <button className="rounded-full border px-4 py-2 text-sm">Request revision</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
