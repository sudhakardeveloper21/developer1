import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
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
    toast("File uploaded. It stays hidden from the client until quality check passes.");
    setUploadOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["employee-order", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title || row.publicId} description={`${row.client?.accountStatus === "deleted" ? "Deleted" : row.client?.companyName} · ${row.packageSnapshotName}`} />
        <StatusBadge value={row.workflowStage} />
        <div className="mt-4"><WorkflowTracker current={row.workflowStage} /></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setTimeOpen(true)}>Log hours</Button>
          <Button variant="secondary" onClick={() => setCreditOpen(true)}>Log Higgsfield credits</Button>
          <Button variant="secondary" onClick={() => setUploadOpen(true)}>Upload files</Button>
        </div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">What to make</h2>
        <p className="mt-3 text-sm text-[#475569]">{row.requirements || "The client brief will appear here."}</p>
        {row.referenceLinks ? <p className="mt-2 text-sm text-[#475569]">{row.referenceLinks}</p> : null}
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Client brief and files</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">My files</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.deliverables || []).map((item: any) => <li key={item.publicId}>{item.title} · {item.releaseStatus}{item.clientVisible ? "" : " · hidden from client"}</li>)}</ul>
        <ul className="mt-3 space-y-3">{(row.tasks || []).map((task: any) => (
          <li key={task.publicId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1DFE2] p-3 text-sm">
            <div>
              <p className="font-medium text-[#101D30]">{task.title}</p>
              <p className="mt-1 text-[#5B6778]">{task.publicId} · send for quality check from the task</p>
            </div>
            <Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/employee/tasks/${task.publicId}`}>Open task</Link>
          </li>
        ))}</ul>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold">My hours</h2>
          <ul className="mt-3 space-y-1 text-sm">{(row.timeLogs || []).map((item: any) => <li key={item.id}>{item.minutes} min · {item.note}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">My credits</h2>
          <ul className="mt-3 space-y-1 text-sm">{(row.creditLogs || []).map((item: any) => <li key={item.id}>{item.credits} credits · {item.note}</li>)}</ul>
        </Card>
      </div>
      <p className="text-sm text-[#475569]">Need something from the client? Ask Uday.</p>
      <FormModal open={timeOpen} title="Log hours" onClose={() => setTimeOpen(false)} onSubmit={logTime} submitLabel="Save hours">
        <Field label="Minutes" required><Input name="minutes" type="number" min={1} required /></Field>
        <Field label="Note"><Input name="note" placeholder="Note" /></Field>
      </FormModal>
      <FormModal open={creditOpen} title="Log credits" onClose={() => setCreditOpen(false)} onSubmit={logCredits} submitLabel="Save credits">
        <Field label="Credits" required><Input name="credits" type="number" min={1} required /></Field>
        <Field label="Note"><Input name="note" placeholder="Note" /></Field>
      </FormModal>
      <FormModal open={uploadOpen} title="Upload files" onClose={() => setUploadOpen(false)} onSubmit={uploadDeliverable} submitLabel="Upload">
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <FileUploader />
      </FormModal>
    </section>
  );
}
