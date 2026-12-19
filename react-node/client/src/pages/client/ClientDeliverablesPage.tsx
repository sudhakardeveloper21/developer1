import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, download } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function ClientDeliverablesPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["client-deliverables"], queryFn: () => api<{ rows: any[] }>("/api/client/deliverables") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];

  async function revise(event: FormEvent<HTMLFormElement>, publicId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/client/deliverables/${publicId}/revision`, { method: "POST", body: JSON.stringify({ feedback: form.get("feedback") }) });
      setMessage("Revision requested.");
      await queryClient.invalidateQueries({ queryKey: ["client-deliverables"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Revision failed.");
    }
  }

  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Deliverables</h1>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      {rows.length === 0 ? <EmptyState title="No deliverables" message="Released files will appear here." /> : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li key={row.publicId} className="rounded-3xl bg-white p-5">
              <div className="flex items-center justify-between">
                <span>{row.title}</span>
                <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={() => download(`/api/client/deliverables/${row.publicId}/download`, row.originalFilename || row.publicId)}>Download</button>
              </div>
              <form className="mt-3 flex flex-col gap-2 md:flex-row" onSubmit={(event) => revise(event, row.publicId)}>
                <input name="feedback" required placeholder="Revision feedback" className="flex-1 rounded-xl border px-3 py-2 text-sm" />
                <button className="rounded-full border px-4 py-2 text-sm">Request revision</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
