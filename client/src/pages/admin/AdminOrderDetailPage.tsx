import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { useLookup } from "../../hooks/useLookup";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader, SearchSelect, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";

function personName(row?: { user?: { firstName?: string; lastName?: string; email?: string } } | null) {
  if (!row?.user) return "Not set";
  return `${row.user.firstName || ""} ${row.user.lastName || ""}`.trim() || row.user.email || "Not set";
}

export function AdminOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const employees = useLookup("/api/admin/assignable-employees", (row) => row.id ? { value: String(row.id), label: String(row.name || row.publicId), hint: `${row.role || ""} · ${row.email || ""}` } : null);
  const qaAdmins = useLookup("/api/admin/assignable-qa", (row) => row.id ? { value: String(row.id), label: String(row.name || "Admin"), hint: `Admin · ${row.email || ""}` } : null);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["admin-order", id], queryFn: () => api<any>(`/api/admin/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const hours = (row.timeLogs || []).reduce((sum: number, item: any) => sum + Number(item.minutes || 0), 0) / 60;
  const credits = (row.creditLogs || []).reduce((sum: number, item: any) => sum + Number(item.credits || 0), 0);
  const qaWaiting = (row.tasks || []).filter((task: any) => ["quality_check", "review"].includes(task.status));

  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/orders/${id}`, {
      method: "POST",
      body: JSON.stringify({
        title: form.get("title"),
        requirements: form.get("requirements"),
        priority: form.get("priority"),
        lifecycleStage: form.get("lifecycleStage"),
        assignedProducerId: form.get("assignedProducerId") || null,
        assignedQaAdministratorId: form.get("assignedQaAdministratorId") || null,
      }),
    });
    setMessage("Order updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title || row.publicId} description={`${row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName} · ${row.packageSnapshotName} · ${formatINR(row.packageSnapshotPrice)}`} />
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusBadge value={row.workflowStage} />
          <StatusBadge value={(row.payments || [])[0]?.status || "pending"} />
        </div>
        <div className="mt-4"><WorkflowTracker current={row.workflowStage} /></div>
        <p className="mt-4 text-sm text-[#475569]">Producer: {personName(row.assignedProducer)} · Quality check: {personName(row.assignedQaAdministrator)}</p>
        <p className="mt-2 text-sm">Hours {hours.toFixed(1)} · Higgsfield credits {credits} of {row.creditBudgetSnapshot || 0} · Revisions used {row.revisionsUsed || 0} of {row.revisionsAllowed || 0}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(query.data.nextStages || []).map((stage: string) => (
            <Button key={stage} variant="secondary" onClick={async () => {
              await api(`/api/admin/orders/${id}/transition`, { method: "POST", body: JSON.stringify({ toStage: stage }) });
              await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
            }}>{stage.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase())}</Button>
          ))}
          {qaWaiting.map((task: any) => (
            <Button key={task.publicId} onClick={async () => {
              await api(`/api/admin/tasks/${task.publicId}/quality/approve`, { method: "POST", body: "{}" });
              await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
            }}>Mark QA passed</Button>
          ))}
        </div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Client brief</h2>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <p className="mt-3 text-sm text-[#475569]">{row.requirements || "No brief yet."}</p>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
        <p className="mt-3 text-sm">Client: {row.client?.user?.deletedAt ? "Deleted" : `${row.client?.user?.firstName || ""} ${row.client?.user?.lastName || ""}`.trim()} · {row.client?.user?.phone || "No phone"} · {row.client?.user?.email || "No email"}</p>
        <Button className="mt-4" onClick={() => setOpen(true)}>Edit order</Button>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Files</h2>
        <p className="mt-2 text-sm text-[#475569]">Files go to the client only after QA passes.</p>
        <ul className="mt-3 space-y-2 text-sm">{(row.deliverables || []).map((item: any) => <li key={item.publicId}>{item.title} · v{item.version} · {item.releaseStatus} · {item.clientVisible ? "Sent to client" : "Hidden from client"}</li>)}</ul>
        <ul className="mt-3 space-y-2 text-sm">{(row.tasks || []).map((task: any) => <li key={task.publicId}><Link className="text-[#163C6D]" to={`/admin/tasks/${task.publicId}`}>{task.publicId} · {task.title}</Link> · {String(task.status).replace(/_/g, " ")}</li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Team notes</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.tasks || []).filter((task: any) => task.internalNotes).map((task: any) => <li key={task.publicId}>{task.internalNotes}</li>)}</ul>
      </Card>
      <FormModal open={open} title="Edit order" size="complex" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save order">
        <Field label="Title"><Input name="title" defaultValue={row.title} /></Field>
        <Field label="Requirements"><Textarea name="requirements" defaultValue={row.requirements} /></Field>
        <Field label="Priority">
          <Select name="priority" defaultValue={row.priority}>
            {["low", "medium", "high"].map((priority) => <option key={priority}>{priority}</option>)}
          </Select>
        </Field>
        <Field label="Lifecycle stage">
          <Select name="lifecycleStage" defaultValue={row.lifecycleStage}>
            {["requested", "approved_for_work", "paid", "brief_complete", "brief_checked", "queued", "in_production", "qa", "delivered", "approved"].map((stage) => <option key={stage}>{stage}</option>)}
          </Select>
        </Field>
        <SearchSelect name="assignedProducerId" label="Producer" options={employees.options} value={row.assignedProducerId || ""} placeholder="Search team" />
        <SearchSelect name="assignedQaAdministratorId" label="Quality check" options={qaAdmins.options} value={row.assignedQaAdministratorId || ""} placeholder="Search admins" />
      </FormModal>
    </section>
  );
}
