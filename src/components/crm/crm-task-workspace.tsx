"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { TaskProgressTracker } from "@/components/portal/tasks/task-progress-tracker";
import { TaskStatusBadge } from "@/components/portal/tasks/task-status-badge";
import { progressIndexFromTaskStatus } from "@/lib/tasks/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";

const STATUSES = [
  "submitted",
  "under_review",
  "brief_complete",
  "brief_checked",
  "queued",
  "in_production",
  "quality_check",
  "awaiting_approval",
  "delivered",
  "completed",
  "revision_requested",
] as const;

type Activity = {
  id: string;
  message: string;
  visibility: string;
  previous_status: string | null;
  new_status: string | null;
  created_at: string;
};

type TaskRow = {
  id: string;
  task_number: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  producer_label: string | null;
  description: string | null;
  clients: { business_name?: string; contact_email?: string } | null;
  client_task_activities?: Activity[];
};

type StaffOption = { id: string; label: string };

export function CrmTaskWorkspace({
  task,
  canAssignStaff,
  staffOptions,
  assignedStaffId: initialAssignedStaffId,
}: {
  task: TaskRow;
  canAssignStaff: boolean;
  staffOptions: StaffOption[];
  assignedStaffId: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(task.status);
  const [priority, setPriority] = useState(task.priority);
  const [dueDate, setDueDate] = useState(task.due_date?.slice(0, 10) ?? "");
  const [producerLabel, setProducerLabel] = useState(task.producer_label ?? "");
  const [assignedStaffId, setAssignedStaffId] = useState(initialAssignedStaffId ?? "");
  const [clientComment, setClientComment] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [saving, setSaving] = useState(false);

  const activities = task.client_task_activities ?? [];
  const clientActivities = activities.filter((a) => a.visibility === "client");
  const internalActivities = activities.filter((a) => a.visibility === "internal");

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/crm/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          priority,
          dueDate: dueDate || null,
          producerLabel: producerLabel || null,
          assignedStaffId: canAssignStaff ? assignedStaffId || null : undefined,
          clientComment: clientComment || null,
          internalNote: internalNote || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      toast({ title: "Task updated" });
      setClientComment("");
      setInternalNote("");
      router.refresh();
    } catch (e) {
      toast({
        title: "Could not save",
        description: e instanceof Error ? e.message : "Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/crm/tasks" className="text-sm text-brand-accent hover:underline">
          ← Client tasks
        </Link>
        <h1 className="mt-2 text-xl font-bold text-brand-navy">
          {task.title}{" "}
          <span className="text-base font-normal text-brand-dark/60">({task.task_number})</span>
        </h1>
        <p className="mt-1 text-sm text-brand-dark/70">
          {task.clients?.business_name ?? "Client"} · {task.clients?.contact_email}
        </p>
        <div className="mt-2">
          <TaskStatusBadge status={task.status} />
        </div>
        {task.description ? (
          <p className="mt-3 text-sm text-brand-dark/80">{task.description}</p>
        ) : null}
      </div>

      <div className="rounded-xl border border-brand-border bg-white p-4">
        <TaskProgressTracker activeIndex={progressIndexFromTaskStatus(status)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-brand-border bg-white p-4">
          <h2 className="text-sm font-semibold text-brand-navy">Update task</h2>
          <div className="mt-3 space-y-3">
            <label className="block text-xs text-brand-dark/70">
              Status
              <select
                className="mt-1 h-10 w-full rounded-md border border-brand-border px-2 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-brand-dark/70">
              Priority
              <select
                className="mt-1 h-10 w-full rounded-md border border-brand-border px-2 text-sm"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="block text-xs text-brand-dark/70">
              Due date
              <Input type="date" className="mt-1" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </label>
            {canAssignStaff ? (
              <label className="block text-xs text-brand-dark/70">
                Assigned staff
                <select
                  className="mt-1 h-10 w-full rounded-md border border-brand-border px-2 text-sm"
                  value={assignedStaffId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setAssignedStaffId(id);
                    const match = staffOptions.find((s) => s.id === id);
                    if (match) setProducerLabel(match.label);
                  }}
                >
                  <option value="">— Unassigned —</option>
                  {staffOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="block text-xs text-brand-dark/70">
              Producer label (client-visible)
              <Input className="mt-1" value={producerLabel} onChange={(e) => setProducerLabel(e.target.value)} />
            </label>
            <label className="block text-xs text-brand-dark/70">
              Message to client
              <textarea
                className="mt-1 min-h-[70px] w-full rounded-md border border-brand-border p-2 text-sm"
                value={clientComment}
                onChange={(e) => setClientComment(e.target.value)}
              />
            </label>
            <label className="block text-xs text-brand-dark/70">
              Internal note
              <textarea
                className="mt-1 min-h-[70px] w-full rounded-md border border-brand-border p-2 text-sm"
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
            </label>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </section>

        <div className="space-y-4">
          <ActivityList title="Client-visible activity" items={clientActivities} />
          <ActivityList title="Internal notes" items={internalActivities} />
        </div>
      </div>
    </div>
  );
}

function ActivityList({
  title,
  items,
}: {
  title: string;
  items: Activity[];
}) {
  return (
    <div className="rounded-xl border border-brand-border bg-white p-4">
      <h2 className="text-sm font-semibold text-brand-navy">{title}</h2>
      <ul className="mt-2 space-y-2 text-sm">
        {items.length ? (
          items.map((a) => (
            <li key={a.id} className="border-b border-brand-border/60 pb-2 last:border-0">
              <p className="text-xs text-brand-dark/55">{a.created_at.slice(0, 16).replace("T", " ")}</p>
              <p>{a.message}</p>
              {a.previous_status && a.new_status ? (
                <p className="text-xs text-brand-dark/60">
                  {a.previous_status} → {a.new_status}
                </p>
              ) : null}
            </li>
          ))
        ) : (
          <li className="text-brand-dark/60">No entries yet.</li>
        )}
      </ul>
    </div>
  );
}