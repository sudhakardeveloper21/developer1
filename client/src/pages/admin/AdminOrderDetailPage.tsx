import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { useLookup } from "../../hooks/useLookup";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader, SearchSelect, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";
import { clientRevisionLimit } from "../../lib/revisions";
import { useToast } from "../../components/Toast";

const STAGE_INDEX: Record<string, number> = {
  submitted: 0,
  requirements_review: 1,
  assigned: 2,
  production: 3,
  quality_review: 4,
  client_review: 5,
  final_delivery: 6,
  completed: 7,
};

const STAGE_ACTIONS: Record<string, string> = {
  submitted: "Return to submitted",
  requirements_review: "Start requirements review",
  assigned: "Mark assigned",
  production: "Start production",
  quality_review: "Send to quality review",
  client_review: "Send to client review",
  final_delivery: "Start final delivery",
  completed: "Mark completed",
};

function personName(row?: { user?: { firstName?: string; lastName?: string; email?: string } } | null) {
  if (!row?.user) return "Not set";
  return `${row.user.firstName || ""} ${row.user.lastName || ""}`.trim() || row.user.email || "Not set";
}

export function AdminOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const employees = useLookup("/api/admin/assignable-employees", (row) => row.id ? { value: String(row.id), label: String(row.name || row.publicId), hint: `${row.role || ""} · ${row.email || ""}` } : null);
  const qaAdmins = useLookup("/api/admin/assignable-qa", (row) => row.id ? { value: String(row.id), label: String(row.name || "Admin"), hint: `Admin · ${row.email || ""}` } : null);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const query = useQuery({ queryKey: ["admin-order", id], queryFn: () => api<any>(`/api/admin/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const hours = (row.timeLogs || []).reduce((sum: number, item: any) => sum + Number(item.minutes || 0), 0) / 60;
  const credits = (row.creditLogs || []).reduce((sum: number, item: any) => sum + Number(item.credits || 0), 0);
  const qaWaiting = (row.tasks || []).filter((task: any) => ["quality_check", "review"].includes(task.status));
  const revisionLimit = clientRevisionLimit(row.revisionsAllowed);
  const currentIndex = STAGE_INDEX[row.workflowStage] ?? 0;
  const nextStages = [...(query.data.nextStages || [])].sort((left: string, right: string) => (STAGE_INDEX[right] ?? 0) - (STAGE_INDEX[left] ?? 0));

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

  async function createTask(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/tasks", {
      method: "POST",
      body: JSON.stringify({
        orderId: row.publicId,
        title: form.get("title"),
        description: form.get("description"),
        assignedEmployeeId: form.get("assignedEmployeeId") || undefined,
      }),
    });
    toast("Task added to this order.");
    setTaskOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
  }

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    const created = await api<{ publicId: string }>("/api/admin/orders", {
      method: "POST",
      body: JSON.stringify({
        clientId: row.client?.publicId,
        packageSlug: row.package?.slug,
        title: form.get("title"),
        requirements: form.get("requirements"),
      }),
    });
    toast("Order added to this package.");
    setOrderOpen(false);
    if (created.publicId) navigate(`/admin/orders/${created.publicId}`);
  }

  async function moveStage(stage: string) {
    try {
      await api(`/api/admin/orders/${id}/transition`, { method: "POST", body: JSON.stringify({ toStage: stage }) });
      await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not move this order.", "error");
    }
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
        <p className="mt-2 text-sm">Hours {hours.toFixed(1)} · Higgsfield credits {credits} of {row.creditBudgetSnapshot || 0} · Revisions used {row.revisionsUsed || 0} of {revisionLimit}</p>
        <div className="mt-5 rounded-xl border border-[#E1DFE2] bg-[#F8FAFC] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6778]">Process</p>
          <p className="mt-1 text-sm text-[#475569]">Move this order forward, or send it back one stage if the brief or assignment needs another look.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {nextStages.map((stage: string) => {
              const forward = (STAGE_INDEX[stage] ?? 0) > currentIndex;
              return (
                <Button
                  key={stage}
                  variant={forward ? "primary" : "secondary"}
                  className={forward ? "min-w-40 px-5" : "min-w-40 border-[#163C6D] text-[#163C6D]"}
                  onClick={() => moveStage(stage)}
                >
                  {forward ? STAGE_ACTIONS[stage] || stage.replace(/_/g, " ") : STAGE_ACTIONS[stage] || `Return to ${stage.replace(/_/g, " ")}`}
                </Button>
              );
            })}
            {qaWaiting.map((task: any) => (
              <Button key={task.publicId} className="min-w-40 px-5" onClick={async () => {
                await api(`/api/admin/tasks/${task.publicId}/quality/approve`, { method: "POST", body: "{}" });
                await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
              }}>Mark QA passed</Button>
            ))}
          </div>
        </div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Client brief</h2>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <p className="mt-3 text-sm text-[#475569]">{row.requirements || "No brief yet."}</p>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
        <p className="mt-3 text-sm">Client: {row.client?.user?.deletedAt ? "Deleted" : `${row.client?.user?.firstName || ""} ${row.client?.user?.lastName || ""}`.trim()} · {row.client?.user?.phone || "No phone"} · {row.client?.user?.email || "No email"}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setOpen(true)}>Edit order</Button>
          <Button variant="secondary" onClick={() => setOrderOpen(true)}>Add order to this package</Button>
        </div>
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Tasks</h2>
            <p className="mt-1 text-sm text-[#475569]">An order can have more than one task. Clients can request revisions {revisionLimit} times only. Used {row.revisionsUsed || 0} of {revisionLimit}.</p>
          </div>
          <Button onClick={() => setTaskOpen(true)}>Add task</Button>
        </div>
        {(row.tasks || []).length === 0 ? <p className="mt-3 text-sm text-[#475569]">No tasks yet. Add the first task for this order.</p> : (
          <ul className="mt-4 space-y-3">
            {(row.tasks || []).map((task: any) => (
              <li key={task.publicId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1DFE2] px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-[#5B6778]">{task.publicId} · {String(task.status).replace(/_/g, " ")}</p>
                </div>
                <Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/admin/tasks/${task.publicId}`}>Open task</Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Files</h2>
        <p className="mt-2 text-sm text-[#475569]">Files go to the client only after QA passes.</p>
        <ul className="mt-3 space-y-2 text-sm">{(row.deliverables || []).map((item: any) => <li key={item.publicId}>{item.title} · v{item.version} · {item.releaseStatus} · {item.clientVisible ? "Sent to client" : "Hidden from client"}</li>)}</ul>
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
      <FormModal open={taskOpen} title="Add task" size="complex" onClose={() => setTaskOpen(false)} onSubmit={createTask} submitLabel="Create task">
        <p className="text-sm text-[#475569]">Clients can request revisions {revisionLimit} times only. This order has used {row.revisionsUsed || 0} of {revisionLimit}.</p>
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Description" /></Field>
        <SearchSelect name="assignedEmployeeId" label="Assignee" options={employees.options} placeholder="Search employees" />
      </FormModal>
      <FormModal open={orderOpen} title="Add order to this package" onClose={() => setOrderOpen(false)} onSubmit={createOrder} submitLabel="Create order">
        <p className="text-sm text-[#475569]">This package can hold more than one order. Clients can request revisions {revisionLimit} times only on each order.</p>
        <Field label="Order name" required><Input name="title" required placeholder="Order name" /></Field>
        <Field label="Requirements"><Textarea name="requirements" placeholder="Requirements" /></Field>
      </FormModal>
    </section>
  );
}
