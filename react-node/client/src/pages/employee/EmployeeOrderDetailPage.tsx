import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { Button, Card, ErrorState, Field, FileUploader, Input, LoadingState, PageHeader, StatusBadge } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";

export function EmployeeOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [timeOpen, setTimeOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const query = useQuery({ queryKey: ["employee-order", id], queryFn: () => api<any>(`/api/employee/orders/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function logTime(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/orders/${id}/time`, { method: "POST", body: JSON.stringify({ minutes: Number(form.get("minutes")), note: form.get("note") }) });
    toast("Time logged.");
    setTimeOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
  }

  async function logCredits(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/orders/${id}/credits`, { method: "POST", body: JSON.stringify({ credits: Number(form.get("credits")), note: form.get("note") }) });
    toast("Credits logged.");
    setCreditOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
  }

  async function uploadDeliverable(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    form.set("orderId", row.publicId);
    await api("/api/employee/deliverables", { method: "POST", body: form });
    toast("Deliverable uploaded.");
    setUploadOpen(false);
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title || row.publicId} description={`${row.client?.companyName} · ${row.packageSnapshotName}`} />
        <StatusBadge value={row.workflowStage} />
        <div className="mt-4"><WorkflowTracker current={row.workflowStage} /></div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(query.data.nextStages || []).map((stage: string) => (
            <Button key={stage} variant="secondary" onClick={async () => {
              await api(`/api/employee/orders/${id}/transition`, { method: "POST", body: JSON.stringify({ toStage: stage }) });
              await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
            }}>{stage.replace(/_/g, " ")}</Button>
          ))}
          <Button onClick={() => setTimeOpen(true)}>Log Time</Button>
          <Button variant="secondary" onClick={() => setCreditOpen(true)}>Log Credits</Button>
          <Button variant="secondary" onClick={() => setUploadOpen(true)}>Upload Deliverable</Button>
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold">Time log</h2>
          <ul className="mt-3 space-y-1 text-sm">{(row.timeLogs || []).map((item: any) => <li key={item.id}>{item.minutes} min · {item.note}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Credit log</h2>
          <ul className="mt-3 space-y-1 text-sm">{(row.creditLogs || []).map((item: any) => <li key={item.id}>{item.credits} credits · {item.note}</li>)}</ul>
        </Card>
      </div>
      <FormModal open={timeOpen} title="Log time" onClose={() => setTimeOpen(false)} onSubmit={logTime} submitLabel="Save time">
        <Field label="Minutes" required><Input name="minutes" type="number" min={1} required /></Field>
        <Field label="Note"><Input name="note" placeholder="Note" /></Field>
      </FormModal>
      <FormModal open={creditOpen} title="Log credits" onClose={() => setCreditOpen(false)} onSubmit={logCredits} submitLabel="Save credits">
        <Field label="Credits" required><Input name="credits" type="number" min={1} required /></Field>
        <Field label="Note"><Input name="note" placeholder="Note" /></Field>
      </FormModal>
      <FormModal open={uploadOpen} title="Upload deliverable" onClose={() => setUploadOpen(false)} onSubmit={uploadDeliverable} submitLabel="Upload">
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <FileUploader />
      </FormModal>
    </section>
  );
}
