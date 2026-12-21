import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api, apiUpload } from "../../api";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { ActivityTimeline } from "../../components/ActivityTimeline";
import { Button, Card, ErrorState, Field, FileUploader, Input, LoadingState, MultiFileUploader, PageHeader, SearchSelect, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useSession } from "../../hooks/useSession";
import { useLookup } from "../../hooks/useLookup";
import { useToast } from "../../components/Toast";

export function EmployeeTaskDetailPage() {
  const { id } = useParams();
  const session = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const canManage = Boolean(session.data?.role && session.data.role !== "CLIENT" && session.data.role !== "SUPER_ADMIN");
  const employees = useLookup(canManage ? "/api/employee/assignable-employees" : "", (row) => row.id ? { value: String(row.id), label: String(row.name || row.publicId), hint: `${row.role || ""} · ${row.email || ""}` } : null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [rejectFiles, setRejectFiles] = useState<File[]>([]);
  const query = useQuery({ queryKey: ["employee-task", id], queryFn: () => api<any>(`/api/employee/tasks/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function updateStatus(status: string) {
    await api(`/api/employee/tasks/${id}`, { method: "POST", body: JSON.stringify({ status }) });
    toast("Task status updated.");
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/tasks/${id}/attachments`, { method: "POST", body: form });
    toast("File uploaded.");
    setUploadOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  async function submitQuality(event: FormEvent<HTMLFormElement>) {
    if (!files.length) throw new Error("Upload at least one completed work file.");
    const form = new FormData(event.currentTarget);
    files.forEach((file) => form.append("files", file));
    await apiUpload(`/api/employee/tasks/${id}/quality-submit`, form);
    toast("Submitted for quality check.");
    setQualityOpen(false);
    setFiles([]);
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  async function assign(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/employee/tasks/${id}/assign`, { method: "POST", body: JSON.stringify({ assignedEmployeeId: form.get("assignedEmployeeId"), priority: form.get("priority"), deadline: form.get("deadline"), instructions: form.get("instructions") }) });
    toast("Task assigned.");
    setAssignOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  async function reject(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    rejectFiles.forEach((file) => form.append("files", file));
    await apiUpload(`/api/employee/tasks/${id}/quality/reject`, form);
    toast("Task returned for corrections.");
    setRejectOpen(false);
    setRejectFiles([]);
    await queryClient.invalidateQueries({ queryKey: ["employee-task", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title} description={`${row.publicId} · ${row.order?.publicId || ""}`} />
        <StatusBadge value={row.status} />
        <div className="mt-4"><WorkflowTracker kind="task" current={row.status} /></div>
        <p className="mt-4 text-sm text-[#475569]">{row.description}</p>
        {row.referenceLinks ? <p className="mt-2 text-sm text-[#475569]">{row.referenceLinks}</p> : null}
        {row.internalNotes ? <p className="mt-2 text-sm text-[#475569]">Assignment instructions: {row.internalNotes}</p> : null}
        <p className="mt-2 text-sm text-[#64748B]">Priority {row.priority} · Deadline {row.expectedDeliveryDate ? new Date(row.expectedDeliveryDate).toLocaleDateString("en-IN") : "—"}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {row.status === "assigned" ? <Button onClick={() => updateStatus("in_progress")}>Start Task</Button> : null}
          {row.status === "in_progress" ? <Button onClick={() => updateStatus("in_production")}>Start Production</Button> : null}
          {row.status === "rejected" ? <Button onClick={() => updateStatus("in_production")}>Start corrections</Button> : null}
          {["in_production", "rejected"].includes(row.status) ? <Button variant="secondary" onClick={() => setUploadOpen(true)}>Upload Work</Button> : null}
          {row.status === "in_production" ? <Button onClick={() => setQualityOpen(true)}>Submit for Quality Check</Button> : null}
          {canManage ? <Button variant="secondary" onClick={() => setAssignOpen(true)}>Assign Employee</Button> : null}
          {canManage && ["quality_check", "review"].includes(row.status) ? <Button onClick={async () => { await api(`/api/employee/tasks/${id}/quality/approve`, { method: "POST", body: "{}" }); toast("Submitted to client."); await queryClient.invalidateQueries({ queryKey: ["employee-task", id] }); }}>Approve and Submit to Client</Button> : null}
          {canManage && ["quality_check", "review"].includes(row.status) ? <Button variant="danger" onClick={() => setRejectOpen(true)}>Reject and Return to Employee</Button> : null}
        </div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Client attachments and references</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => item.purpose === "client_requirement" || item.clientVisible).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Correction notes</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.comments || []).filter((item: any) => String(item.body || "").includes("Correction required") || String(item.body || "").includes("Client revision")).map((item: any) => <li key={item.id}>{item.body}</li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Work files</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Activity history</h2>
        <div className="mt-4"><ActivityTimeline events={(row.statusHistory || []).map((item: any) => ({ id: item.id, event: `${item.fromStatus || "created"} to ${item.toStatus}`, message: item.note, createdAt: item.createdAt }))} /></div>
      </Card>
      <FormModal open={uploadOpen} title="Upload work" onClose={() => setUploadOpen(false)} onSubmit={upload} submitLabel="Upload">
        <FileUploader required />
      </FormModal>
      <FormModal open={qualityOpen} title="Submit for Quality Check" size="complex" onClose={() => setQualityOpen(false)} onSubmit={submitQuality} submitLabel="Submit for Quality Check">
        <p className="text-sm text-[#475569]">{row.publicId}</p>
        <Field label="Completed work description" required><Textarea name="description" required /></Field>
        <Field label="Reference or preview links"><Textarea name="links" /></Field>
        <Field label="Employee notes"><Textarea name="notes" /></Field>
        <MultiFileUploader files={files} onChange={setFiles} />
      </FormModal>
      <FormModal open={assignOpen} title="Assign employee" size="complex" onClose={() => setAssignOpen(false)} onSubmit={assign} submitLabel="Assign Task">
        <SearchSelect name="assignedEmployeeId" label="Employee" required options={employees.options} value={row.assignedEmployeeId || ""} placeholder="Search employees" />
        <Field label="Priority"><Select name="priority" defaultValue={row.priority}>{["low", "medium", "high"].map((priority) => <option key={priority}>{priority}</option>)}</Select></Field>
        <Field label="Deadline"><Input name="deadline" type="date" /></Field>
        <Field label="Assignment instructions"><Textarea name="instructions" defaultValue={row.internalNotes} /></Field>
      </FormModal>
      <FormModal open={rejectOpen} title="Reject and return to employee" onClose={() => setRejectOpen(false)} onSubmit={reject} submitLabel="Confirm Rejection">
        <Field label="Rejection reason" required><Input name="reason" required /></Field>
        <Field label="Correction notes" required><Textarea name="notes" required /></Field>
        <Field label="Revised deadline"><Input name="deadline" type="date" /></Field>
        <MultiFileUploader files={rejectFiles} onChange={setRejectFiles} />
      </FormModal>
    </section>
  );
}
