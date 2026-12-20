import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Button, Card, EmptyState, ErrorState, LoadingState, Modal, PageHeader, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";

export function ClientApprovalsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [approveId, setApproveId] = useState("");
  const [reviseId, setReviseId] = useState("");
  const query = useQuery({ queryKey: ["client-approvals"], queryFn: () => api<{ rows: any[] }>("/api/client/approvals") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];

  async function approve() {
    await api(`/api/client/tasks/${approveId}/approve`, { method: "POST", body: "{}" });
    toast("Task approved.");
    setApproveId("");
    await queryClient.invalidateQueries({ queryKey: ["client-approvals"] });
  }

  async function revise(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/client/tasks/${reviseId}/revision`, { method: "POST", body: JSON.stringify({ note: form.get("note") }) });
    toast("Revision requested.");
    setReviseId("");
    await queryClient.invalidateQueries({ queryKey: ["client-approvals"] });
  }

  return (
    <section>
      <PageHeader title="Approvals" description="Review completed work and approve it or request a revision." />
      {rows.length === 0 ? <EmptyState title="No approvals waiting" message="Tasks in review will appear here." /> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.publicId}>
              <Card>
                <div className="flex items-center justify-between gap-3">
                  <Link to={`/client/tasks/${row.publicId}`} className="font-semibold text-[#163C6D]">{row.title}</Link>
                  <StatusBadge value={row.status} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => setApproveId(row.publicId)}>Approve</Button>
                  <Button variant="secondary" onClick={() => setReviseId(row.publicId)}>Request revision</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={Boolean(approveId)} title="Approve this work?" onClose={() => setApproveId("")} size="small" footer={
        <>
          <Button variant="secondary" onClick={() => setApproveId("")}>Cancel</Button>
          <Button onClick={approve}>Confirm approval</Button>
        </>
      }>
        <p className="text-sm text-[#475569]">Approving confirms the deliverable is accepted.</p>
      </Modal>
      <FormModal open={Boolean(reviseId)} title="Request revision" onClose={() => setReviseId("")} onSubmit={revise} submitLabel="Send revision request">
        <Textarea name="note" required placeholder="Revision comments" />
      </FormModal>
    </section>
  );
}
