import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ClientTaskProgress } from "../../components/ClientTaskProgress";
import { clientStageLabel, WorkflowTracker } from "../../components/WorkflowTracker";
import { Button, Card, ErrorState, Field, FileUploader, Input, LoadingState, PageHeader, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";
import { clientRevisionLimit, revisionsRemaining } from "../../lib/revisions";

function addWorkingDays(from: Date, days: number) {
  const date = new Date(from);
  let left = days;
  while (left > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) left -= 1;
  }
  return date;
}

export function ClientOrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: ["client-order", id], queryFn: () => api<any>(`/api/client/orders/${id}`), enabled: Boolean(id) });
  const [open, setOpen] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const reviewTasks = (row.tasks || []).filter((task: any) => ["review", "submitted_to_client"].includes(task.status));
  const deliveredAt = (row.statusHistory || []).find((item: any) => ["submitted_to_client", "client_review", "delivered"].includes(item.toStage))?.createdAt;
  const autoApprove = deliveredAt ? addWorkingDays(new Date(deliveredAt), 5) : null;
  const deliverables = row.deliverables || [];
  const snapshotItems = Array.isArray(row.deliverablesSnapshot) ? row.deliverablesSnapshot : Array.isArray(row.subscription?.deliverablesSnapshot) ? row.subscription.deliverablesSnapshot : [];
  const packageItems = (snapshotItems.length ? snapshotItems : row.package?.deliverables || []) as any[];
  const activity = [
    ...(row.statusHistory || []).map((item: any) => ({
      id: item.id,
      message: String(item.toStage || "").replace(/_/g, " "),
      createdAt: item.createdAt,
    })),
    ...(row.tasks || []).flatMap((task: any) => (task.statusHistory || []).map((item: any) => ({
      id: item.id,
      message: `${task.title || task.publicId}: ${item.message}`,
      createdAt: item.createdAt,
    }))),
  ].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());

  async function upload(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/client/orders/${id}/requirements`, { method: "POST", body: form });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["client-order", id] });
  }

  async function saveBrief(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/client/orders/${id}/brief`, {
      method: "POST",
      body: JSON.stringify({
        requirements: form.get("requirements"),
        referenceLinks: form.get("referenceLinks"),
      }),
    });
    toast("Brief saved.");
    setBriefOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["client-order", id] });
  }

  async function approveAll() {
    for (const task of reviewTasks) {
      await api(`/api/client/tasks/${task.publicId}/approve`, { method: "POST", body: "{}" });
    }
    toast("Files approved.");
    await queryClient.invalidateQueries({ queryKey: ["client-order", id] });
  }

  async function requestChanges(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    const note = String(form.get("note") || "");
    await api(`/api/client/orders/${id}/revision`, { method: "POST", body: JSON.stringify({ note }) });
    toast("Change request sent. This uses one of 2 revision requests.");
    setChangeOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["client-order", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title || row.publicId} description={`${row.publicId} · ${row.packageSnapshotName}`} />
        <p className="text-sm font-medium text-[#163C6D]">{clientStageLabel(row.workflowStage)}</p>
        <div className="mt-4"><WorkflowTracker kind="client" current={row.workflowStage} /></div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Tasks in this order</h2>
        <p className="mt-1 text-sm text-[#5B6778]">Each task shows where the work is now, including assignment, production, and quality check.</p>
        <div className="mt-4 space-y-3">
          {(row.tasks || []).length === 0 ? <p className="text-sm text-[#5B6778]">Tasks will appear here when work starts on this order.</p> : (row.tasks || []).map((task: any) => (
            <ClientTaskProgress key={task.publicId} task={task} />
          ))}
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.7fr)]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Your files</h2>
              {reviewTasks.length ? (
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" disabled={revisionsRemaining(row.revisionsUsed, row.revisionsAllowed) === 0} onClick={() => setChangeOpen(true)}>Request changes</Button>
                  <Button onClick={approveAll}>Approve all</Button>
                </div>
              ) : null}
            </div>
            <p className="mt-2 text-sm text-[#5B6778]">Revisions left: {revisionsRemaining(row.revisionsUsed, row.revisionsAllowed)} of {clientRevisionLimit(row.revisionsAllowed)}. You can request revisions 2 times only.{autoApprove ? ` · Auto-approves on ${autoApprove.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} if we don't hear from you` : ""}</p>
            {deliverables.length === 0 ? <p className="mt-3 text-sm text-[#5B6778]">Files appear here after quality check passes.</p> : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {deliverables.map((item: any) => (
                  <article key={item.publicId} className="overflow-hidden rounded-xl border border-[#E1DFE2] bg-[#F3F4F8]">
                    <div className="flex h-28 items-center justify-center text-xs uppercase tracking-wide text-[#5B6778]">{item.contentType?.startsWith("video") ? "Video" : "File"}</div>
                    <div className="bg-white p-3">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="text-xs text-[#5B6778]">Version {item.version} · {item.releaseStatus}</p>
                      <a className="mt-2 inline-flex text-sm text-[#163C6D]" href={`/api/client/deliverables/${item.publicId}/download`}>Download</a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Your brief and files</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-[#5B6778]">Package</dt>
                <dd className="mt-1 font-medium">{row.packageSnapshotName || row.package?.name || "Package"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-[#5B6778]">Order</dt>
                <dd className="mt-1 font-medium">{row.title || row.publicId}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-[#5B6778]">{row.requirements || "Send your brief and files so production can start."}</p>
            {row.referenceLinks ? <p className="mt-2 text-sm text-[#5B6778]">{row.referenceLinks}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => setBriefOpen(true)}>Fill the brief</Button>
              <Button variant="secondary" onClick={() => setOpen(true)}>Upload brief files</Button>
            </div>
            <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="text-sm font-semibold">What's in your package</h2>
            {packageItems.length === 0 ? <p className="mt-3 text-sm text-[#5B6778]">Package inclusions will appear here.</p> : (
              <ul className="mt-3 space-y-2 text-sm text-[#5B6778]">
                {packageItems.map((item: any) => (
                  <li key={typeof item === "string" ? item : item.id || item.text}>{typeof item === "string" ? item : item.text}</li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Activity</h2>
            {activity.length === 0 ? <p className="mt-3 text-sm text-[#5B6778]">Updates for this order will appear here.</p> : (
              <ul className="mt-3 space-y-2 text-sm text-[#5B6778]">
                {activity.map((item: any) => <li key={item.id}>{item.message} · {new Date(item.createdAt).toLocaleDateString("en-IN")}</li>)}
              </ul>
            )}
          </Card>
        </div>
      </div>
      <FormModal open={briefOpen} title="Fill the brief" description="Send the details for this package and order. Additional brief fields will be added after they are confirmed." onClose={() => setBriefOpen(false)} onSubmit={saveBrief} submitLabel="Save brief">
        <Field label="Selected package"><Input value={row.packageSnapshotName || row.package?.name || ""} readOnly /></Field>
        <Field label="Selected order"><Input value={row.title || row.publicId} readOnly /></Field>
        <Field label="Description" required><Textarea name="requirements" required defaultValue={row.requirements || ""} placeholder="Describe the work, product and where it will be used." /></Field>
        <Field label="Reference links"><Textarea name="referenceLinks" defaultValue={row.referenceLinks || ""} placeholder="Links to products, logos or examples" /></Field>
      </FormModal>
      <FormModal open={open} title="Upload brief files" onClose={() => setOpen(false)} onSubmit={upload} submitLabel="Upload">
        <FileUploader required />
      </FormModal>
      <FormModal open={changeOpen} title="Request changes" onClose={() => setChangeOpen(false)} onSubmit={requestChanges} submitLabel="Send change request">
        <p className="text-sm text-[#5B6778]">You can request revisions 2 times only. This order has used {row.revisionsUsed || 0} of {clientRevisionLimit(row.revisionsAllowed)}.</p>
        <Field label="What should change?" required><Textarea name="note" required placeholder="Mark everything you want changed in one go." /></Field>
      </FormModal>
    </section>
  );
}
