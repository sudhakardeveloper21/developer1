"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { TaskProgressTracker } from "@/components/portal/tasks/task-progress-tracker";
import { TaskStatusBadge } from "@/components/portal/tasks/task-status-badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { formatTaskDates } from "@/lib/tasks/format";
import type { ClientTaskStatus } from "@/lib/tasks/types";

export type TaskDetailProps = {
  id: string;
  source: "client_task" | "order";
  taskNumber: string;
  title: string;
  status: string;
  progressIndex: number;
  revisionRequested: boolean;
  description: string | null;
  serviceName: string | null;
  packageName: string | null;
  submittedAt: string;
  dueDate: string | null;
  producerLabel: string | null;
  creativeDirection: string | null;
  revisionLimit: number;
  revisionsUsed: number;
  referenceLinks: string[];
  attachments: { id: string; fileName: string; storagePath: string }[];
  activities: { id: string; message: string; createdAt: string }[];
  deliverables: { id: string; title: string; status: string }[];
  revisions: { id: string; notes: string; createdAt: string }[];
};

export function TaskDetailClient({ task }: { task: TaskDetailProps }) {
  const router = useRouter();
  const [revisionNotes, setRevisionNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const showApprove = ["delivered", "awaiting_approval"].includes(task.status) && !task.revisionRequested;
  const showRevision =
    ["delivered", "awaiting_approval", "completed"].includes(task.status) &&
    task.revisionsUsed < task.revisionLimit;

  async function postAction(action: "approve" | "revision", body?: { notes?: string }) {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/tasks/${task.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      toast({ title: action === "approve" ? "Task approved" : "Revision requested" });
      router.refresh();
    } catch (e) {
      toast({
        title: "Action failed",
        description: e instanceof Error ? e.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function openAttachment(path: string) {
    const res = await fetch("/api/files/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
    });
    const data = (await res.json()) as { url?: string };
    if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
  }

  const dates = formatTaskDates(task.submittedAt, task.dueDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/portal/tasks" className="text-xs text-brand-accent hover:underline">
            ← My Tasks
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-brand-navy">{task.title}</h1>
          <p className="mt-1 text-sm text-brand-dark/70">
            {task.taskNumber}
            {task.packageName ? ` · ${task.packageName}` : ""} · {dates}
          </p>
        </div>
        <TaskStatusBadge status={task.status as ClientTaskStatus} revisionRequested={task.revisionRequested} />
      </div>

      <div className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
        <TaskProgressTracker activeIndex={task.progressIndex} />
      </div>

      <section className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
        <h2 className="text-sm font-semibold text-brand-navy">Details</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-brand-dark/60">Service</dt>
            <dd className="font-medium">{task.serviceName ?? "Creative"}</dd>
          </div>
          <div>
            <dt className="text-brand-dark/60">Assigned team</dt>
            <dd className="font-medium">{task.producerLabel ?? "Content Club team"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-brand-dark/60">Description</dt>
            <dd className="font-medium">{task.description ?? "—"}</dd>
          </div>
          {task.creativeDirection ? (
            <div className="sm:col-span-2">
              <dt className="text-brand-dark/60">Creative direction</dt>
              <dd className="font-medium">{task.creativeDirection}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {task.referenceLinks.length ? (
        <section className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Reference links</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {task.referenceLinks.map((url) => (
              <li key={url}>
                <a href={url} className="text-brand-accent underline" target="_blank" rel="noreferrer">
                  {url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {task.attachments.length ? (
        <section className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Attachments</h2>
          <ul className="mt-2 space-y-2">
            {task.attachments.map((a) => (
              <li key={a.id}>
                <Button type="button" size="sm" variant="outline" onClick={() => openAttachment(a.storagePath)}>
                  {a.fileName}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="deliverables" className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
        <h2 className="text-sm font-semibold text-brand-navy">Deliverables</h2>
        {task.deliverables.length ? (
          <ul className="mt-2 space-y-2 text-sm">
            {task.deliverables.map((d) => (
              <li key={d.id} className="flex justify-between gap-2">
                <span className="font-medium">{d.title}</span>
                <span className="capitalize text-brand-dark/60">{d.status.replace(/_/g, " ")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-brand-dark/60">Deliverables will appear after studio delivery.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2" id="approve">
          {showApprove ? (
            <Button disabled={busy} onClick={() => postAction("approve")}>
              Approve task
            </Button>
          ) : null}
          {task.source === "order" ? (
            <Button variant="outline" size="sm" asChild>
              <Link href="/portal/deliverables">Download files</Link>
            </Button>
          ) : null}
        </div>
      </section>

      {showRevision ? (
        <section id="revision" className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Request revision</h2>
          <p className="mt-1 text-xs text-brand-dark/60">
            {Math.max(0, task.revisionLimit - task.revisionsUsed)} revision
            {task.revisionLimit - task.revisionsUsed === 1 ? "" : "s"} remaining
          </p>
          <textarea
            className="mt-3 min-h-[80px] w-full rounded-md border border-brand-border p-3 text-sm"
            placeholder="What should we adjust?"
            value={revisionNotes}
            onChange={(e) => setRevisionNotes(e.target.value)}
          />
          <Button
            className="mt-2"
            variant="outline"
            disabled={busy || !revisionNotes.trim()}
            onClick={() => postAction("revision", { notes: revisionNotes.trim() })}
          >
            Submit revision request
          </Button>
        </section>
      ) : null}

      {task.revisions.length ? (
        <section className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Revision history</h2>
          <ul className="mt-2 space-y-3 text-sm">
            {task.revisions.map((r) => (
              <li key={r.id}>
                <p className="text-xs text-brand-dark/55">{r.createdAt.slice(0, 10)}</p>
                <p>{r.notes}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {task.activities.length ? (
        <section className="rounded-xl border border-brand-border bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Activity</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {task.activities.map((a) => (
              <li key={a.id}>
                <span className="text-xs text-brand-dark/55">{a.createdAt.slice(0, 16).replace("T", " ")}</span>
                <p>{a.message}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}