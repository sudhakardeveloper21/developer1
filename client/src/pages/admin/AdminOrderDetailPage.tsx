import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { useLookup } from "../../hooks/useLookup";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader, SearchSelect, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";

export function AdminOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const employees = useLookup("/api/admin/assignable-employees", (row) => row.id ? { value: String(row.id), label: String(row.name || row.publicId), hint: `${row.role || ""} · ${row.email || ""}` } : null);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["admin-order", id], queryFn: () => api<any>(`/api/admin/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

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
        assignedAccountManagerId: form.get("assignedAccountManagerId") || null,
      }),
    });
    setMessage("Order updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title || row.publicId} description={`${row.client?.companyName} · ${row.packageSnapshotName} · ${formatINR(row.packageSnapshotPrice)}`} />
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusBadge value={row.workflowStage} />
          <StatusBadge value={(row.payments || [])[0]?.status || "pending"} />
        </div>
        <div className="mt-4"><WorkflowTracker current={row.workflowStage} /></div>
        <p className="mt-4 text-sm text-[#475569]">Lifecycle: {String(row.lifecycleStage || "").replace(/_/g, " ")}</p>
        <p className="mt-2 text-sm">Tasks: {(row.tasks || []).length} · Deliverables: {(row.deliverables || []).length} · Time logs: {(row.timeLogs || []).length} · Credit logs: {(row.creditLogs || []).length}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(query.data.nextStages || []).map((stage: string) => (
            <Button key={stage} variant="secondary" onClick={async () => {
              await api(`/api/admin/orders/${id}/transition`, { method: "POST", body: JSON.stringify({ toStage: stage }) });
              await queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
            }}>{stage.replace(/_/g, " ")}</Button>
          ))}
        </div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Order details</h2>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <p className="mt-3 text-sm text-[#475569]">{row.requirements}</p>
        <Button className="mt-4" onClick={() => setOpen(true)}>Edit order</Button>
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
        <SearchSelect name="assignedProducerId" label="Producer" options={employees.options.filter((option) => !option.hint || option.hint === "PRODUCER" || option.hint.includes("PRODUCER"))} value={row.assignedProducerId || ""} placeholder="Search producers" />
        <SearchSelect name="assignedAccountManagerId" label="Account manager" options={employees.options} value={row.assignedAccountManagerId || ""} placeholder="Search team" />
      </FormModal>
    </section>
  );
}
