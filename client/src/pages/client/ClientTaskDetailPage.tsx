import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { Button, Card, ErrorState, LoadingState, PageHeader, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";

export function ClientTaskDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [reviseOpen, setReviseOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const query = useQuery({ queryKey: ["client-task", id], queryFn: () => api<any>(`/api/client/tasks/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function revise(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/client/tasks/${id}/revision`, { method: "POST", body: JSON.stringify({ note: form.get("note") }) });
    setMessage("Revision requested.");
    setReviseOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["client-task", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title} description={`${row.publicId} · ${row.order?.publicId || ""}`} />
        <StatusBadge value={row.status} />
        <div className="mt-4"><WorkflowTracker kind="task" current={row.status} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.description}</p>
        {row.referenceLinks ? <p className="mt-2 text-sm text-[#475569]">{row.referenceLinks}</p> : null}
        {row.order?.publicId ? <p className="mt-3 text-sm"><Link className="text-[#163C6D]" to={`/client/orders/${row.order.publicId}`}>Open related order</Link></p> : null}
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        {query.data.canReview ? (
          <div className="mt-6 space-y-3">
            <Button onClick={() => setApproveOpen(true)}>Approve Task</Button>
            <FormModal open={approveOpen} title="Approve this work?" onClose={() => setApproveOpen(false)} onSubmit={async (event) => {
              event.preventDefault();
              await api(`/api/client/tasks/${id}/approve`, { method: "POST", body: "{}" });
              setApproveOpen(false);
              setMessage("Task approved and completed.");
              await queryClient.refetchQueries({ queryKey: ["client-task", id] });
            }} submitLabel="Confirm approval">
              <p className="text-sm text-[#475569]">Approving confirms the deliverable is accepted and completes the task.</p>
            </FormModal>
            <Button variant="secondary" onClick={() => setReviseOpen(true)}>Request revision</Button>
            <FormModal open={reviseOpen} title="Request revision" onClose={() => setReviseOpen(false)} onSubmit={revise} submitLabel="Send revision request">
              <Textarea name="note" required placeholder="Revision comments" />
            </FormModal>
          </div>
        ) : null}
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Original requirements</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => item.purpose === "client_requirement").map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      {["submitted_to_client", "approved", "completed"].includes(row.status) ? (
        <Card>
          <h2 className="text-sm font-semibold">Approved deliverable</h2>
          <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => String(item.purpose || "").startsWith("deliverable")).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
        </Card>
      ) : null}
    </section>
  );
}
