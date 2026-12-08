import Link from "next/link";
import type { ClientTaskView } from "@/lib/tasks/types";
import { TaskProgressTracker } from "@/components/portal/tasks/task-progress-tracker";
import { TaskStatusBadge } from "@/components/portal/tasks/task-status-badge";
import { Button } from "@/components/ui/button";
import { formatTaskDates } from "@/lib/tasks/format";

export function ClientTaskCard({ task }: { task: ClientTaskView }) {
  const dates = formatTaskDates(task.submittedAt, task.dueDate);
  const metaLine = `${task.serviceName ?? "Creative"}${task.packageName ? ` · ${task.packageName}` : ""}`;
  const idLine = `Task ${task.taskNumber}${task.orderNumber ? ` · Order ${task.orderNumber}` : ""} · ${dates}`;

  const showApprove = ["delivered", "awaiting_approval"].includes(task.status);
  const showRevision =
    ["delivered", "awaiting_approval", "completed"].includes(task.status) &&
    task.revisionsUsed < task.revisionLimit;
  const showDeliverables = ["delivered", "awaiting_approval", "completed", "quality_check"].includes(
    task.status,
  );

  return (
    <article className="rounded-xl border border-brand-border bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-brand-navy md:text-lg">{task.title}</h3>
          <p className="mt-1 text-sm text-brand-dark/70">{metaLine}</p>
          <p className="mt-0.5 text-xs text-brand-dark/55">{idLine}</p>
        </div>
        <TaskStatusBadge status={task.status} revisionRequested={task.revisionRequested} />
      </div>

      <div className="mt-5">
        <TaskProgressTracker activeIndex={task.progressIndex} />
      </div>

      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-brand-dark/80">
        <div>
          <span className="font-normal">Creative route chosen: </span>
          <span className="font-semibold text-brand-navy">
            {task.creativeDirection ?? "—"}
          </span>
        </div>
        <div>
          <span className="font-normal">Revisions left: </span>
          <span className="font-semibold text-brand-navy">
            {Math.max(0, task.revisionLimit - task.revisionsUsed)} of {task.revisionLimit}
          </span>
        </div>
        <div>
          <span className="font-normal">Your producer: </span>
          <span className="font-semibold text-brand-navy">{task.producerLabel ?? "Assigned soon"}</span>
        </div>
        {task.accountManagerName ? (
          <div>
            <span className="font-normal">Account manager: </span>
            <span className="font-semibold text-brand-navy">{task.accountManagerName}</span>
          </div>
        ) : null}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild>
          <Link href={`/portal/tasks/${task.id}`}>View task</Link>
        </Button>
        {showDeliverables ? (
          <Button size="sm" variant="outline" asChild>
            <Link href={`/portal/tasks/${task.id}#deliverables`}>Review deliverables</Link>
          </Button>
        ) : null}
        {showRevision ? (
          <Button size="sm" variant="outline" asChild>
            <Link href={`/portal/tasks/${task.id}#revision`}>Request revision</Link>
          </Button>
        ) : null}
        {showApprove && !task.revisionRequested ? (
          <Button size="sm" asChild>
            <Link href={`/portal/tasks/${task.id}#approve`}>Approve task</Link>
          </Button>
        ) : null}
      </div>
    </article>
  );
}