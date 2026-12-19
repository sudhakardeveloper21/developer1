import { FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { WorkflowTracker } from "../../components/WorkflowTracker";

export function ClientOrderDetailPage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ["client-order", id], queryFn: () => api<any>(`/api/client/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/client/orders/${id}/requirements`, { method: "POST", body: form });
    window.location.reload();
  }

  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-white p-6">
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title || row.publicId}</h1>
        <p className="mt-2 text-sm">{row.packageSnapshotName} · agreed ₹{row.packageSnapshotPrice}</p>
        <div className="mt-4"><WorkflowTracker current={row.lifecycleStage} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.requirements}</p>
      </div>
      <form className="rounded-3xl bg-white p-6" onSubmit={upload}>
        <h2 className="font-semibold">Upload requirement file</h2>
        <input name="file" type="file" required className="mt-3 block" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Upload</button>
      </form>
    </section>
  );
}
