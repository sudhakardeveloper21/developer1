import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { Button, Card, ErrorState, FileUploader, LoadingState, PageHeader, StatusBadge } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { ClientTaskModal } from "../../components/ClientTaskModal";
import { formatINR } from "../../lib/format";
import { useToast } from "../../components/Toast";

export function ClientOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: ["client-order", id], queryFn: () => api<any>(`/api/client/orders/${id}`), enabled: Boolean(id) });
  const [open, setOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function upload(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/client/orders/${id}/requirements`, { method: "POST", body: form });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["client-order", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title || row.publicId} description={`${row.publicId} · ${row.packageSnapshotName} · agreed ${formatINR(row.packageSnapshotPrice)}`} actions={<Button onClick={() => setTaskOpen(true)}>Add Task</Button>} />
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={row.workflowStage} />
          <StatusBadge value={row.orderStatus || "pending"} />
        </div>
        <div className="mt-4"><WorkflowTracker current={row.workflowStage} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.requirements}</p>
        {row.referenceLinks ? <p className="mt-2 text-sm text-[#475569]">{row.referenceLinks}</p> : null}
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Tasks</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.tasks || []).map((task: any) => <li key={task.publicId}><Link className="text-[#163C6D]" to={`/client/tasks/${task.publicId}`}>{task.publicId} · {task.title}</Link></li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Requirement files</h2>
        <Button className="mt-3" onClick={() => setOpen(true)}>Upload requirement file</Button>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      <FormModal open={open} title="Upload requirement file" onClose={() => setOpen(false)} onSubmit={upload} submitLabel="Upload">
        <FileUploader required />
      </FormModal>
      <ClientTaskModal
        open={taskOpen}
        orders={[{ publicId: row.publicId, title: row.title, lifecycleStage: row.lifecycleStage, orderStatus: row.orderStatus }]}
        defaultOrderId={row.publicId}
        onClose={() => setTaskOpen(false)}
        onCreated={async () => {
          toast("Task submitted successfully.");
          setTaskOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["client-order", id] });
        }}
      />
    </section>
  );
}
