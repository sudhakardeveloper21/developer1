import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

export function SubscriptionRequestDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({
    queryKey: ["admin-request", id],
    queryFn: () => api<{ row: any }>(`/api/admin/subscription-requests/${id}`),
    enabled: Boolean(id),
  });

  async function act(action: string, extra: Record<string, unknown> = {}) {
    try {
      const result = await api<any>(`/api/admin/subscription-requests/${id}/action`, {
        method: "POST",
        body: JSON.stringify({ action, ...extra }),
      });
      setMessage(result.activationPath ? `Approved. Demo activation path: ${result.activationPath}` : "Updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin-request", id] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Action failed.");
    }
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await act("note", { adminNotes: form.get("adminNotes"), status: form.get("status") });
  }

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-white p-6">
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.publicId}</h1>
        <p className="mt-2">{row.fullName} · {row.businessName} · {row.email}</p>
        <p className="mt-2">{row.package?.name} · ₹{row.priceSnapshot} + GST ₹{row.gstSnapshot}</p>
        <div className="mt-3"><StatusBadge value={row.status} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.requirements || "No additional requirements."}</p>
        {message ? <p className="mt-4 text-sm">{message}</p> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={() => act("approve")}>Approve</button>
          <button className="rounded-full border px-4 py-2 text-sm" onClick={() => act("reject")}>Reject</button>
          <button className="rounded-full border px-4 py-2 text-sm" onClick={() => act("request_info")}>Request more information</button>
          <button className="rounded-full border px-4 py-2 text-sm" onClick={() => act("resend")}>Resend activation</button>
          <button className="rounded-full border px-4 py-2 text-sm" onClick={() => act("retry_email")}>Retry confirmation email</button>
        </div>
      </div>
      <form className="rounded-3xl bg-white p-6" onSubmit={saveNote}>
        <label className="block text-sm">Admin notes<textarea name="adminNotes" defaultValue={row.adminNotes} className="mt-2 w-full rounded-xl border px-3 py-2" /></label>
        <label className="mt-3 block text-sm">Status
          <select name="status" defaultValue={row.status} className="mt-2 w-full rounded-xl border px-3 py-2">
            {["new", "under_review", "contacted", "on_hold", "approved", "activation_sent", "activated", "rejected"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save review</button>
      </form>
    </section>
  );
}
