import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { Button, Card, ErrorState, Field, LoadingState, PageHeader, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";

export function SubscriptionRequestDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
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
    const form = new FormData(event.currentTarget);
    await act("note", { adminNotes: form.get("adminNotes"), status: form.get("status") });
    setOpen(false);
  }

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.fullName} description={`${row.publicId} · ${row.businessName} · ${row.email}`} />
        <p className="text-sm">{row.package?.name} · {formatINR(row.priceSnapshot)} + GST {formatINR(row.gstSnapshot)}</p>
        <div className="mt-3"><StatusBadge value={row.status} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.requirements || "No additional requirements."}</p>
        {message ? <p className="mt-4 text-sm">{message}</p> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={() => act("approve")}>Approve</Button>
          <Button variant="secondary" onClick={() => act("reject")}>Reject</Button>
          <Button variant="secondary" onClick={() => act("request_info")}>Request more information</Button>
          <Button variant="secondary" onClick={() => act("resend")}>Resend activation</Button>
          <Button variant="secondary" onClick={() => act("retry_email")}>Retry confirmation email</Button>
        </div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Review notes</h2>
        <p className="mt-2 text-sm text-[#475569]">{row.adminNotes || "No notes yet."}</p>
        <Button className="mt-4" variant="secondary" onClick={() => setOpen(true)}>Edit review</Button>
      </Card>
      <FormModal open={open} title="Edit review" onClose={() => setOpen(false)} onSubmit={saveNote} submitLabel="Save review">
        <Field label="Admin notes"><Textarea name="adminNotes" defaultValue={row.adminNotes} /></Field>
        <Field label="Status">
          <Select name="status" defaultValue={row.status}>
            {["new", "under_review", "contacted", "on_hold", "approved", "activation_sent", "activated", "rejected"].map((status) => <option key={status}>{status}</option>)}
          </Select>
        </Field>
      </FormModal>
    </section>
  );
}
