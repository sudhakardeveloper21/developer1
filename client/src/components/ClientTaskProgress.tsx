import { Link } from "react-router-dom";
import { clientTaskLabel, WorkflowTracker } from "./WorkflowTracker";
import { StatusBadge } from "./ui";

export function ClientTaskProgress({
  task,
  compact = false,
}: {
  task: {
    publicId: string;
    title?: string;
    status?: string;
    currentUpdate?: string;
    statusHistory?: Array<{ id: string; message?: string; toStatus?: string; createdAt: string }>;
  };
  compact?: boolean;
}) {
  const updates = [...(task.statusHistory || [])].reverse().slice(0, compact ? 2 : 6);
  return (
    <article className="rounded-xl border border-[#E1DFE2] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[#101D30]">{task.title || task.publicId}</h4>
          <p className="mt-1 text-xs text-[#5B6778]">{task.publicId}</p>
        </div>
        <StatusBadge value={clientTaskLabel(task.status)} />
      </div>
      <p className="mt-3 text-sm text-[#163C6D]">{task.currentUpdate || clientTaskLabel(task.status)}</p>
      <div className="mt-3"><WorkflowTracker kind="clientTask" current={task.status} compact /></div>
      {updates.length ? (
        <ul className="mt-3 space-y-1 text-sm text-[#5B6778]">
          {updates.map((item) => (
            <li key={item.id}>{item.message || String(item.toStatus || "").replace(/_/g, " ")} · {new Date(item.createdAt).toLocaleDateString("en-IN")}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-[#5B6778]">Updates for this task will appear here as work moves.</p>
      )}
      <Link className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/client/tasks/${task.publicId}`}>Open task</Link>
    </article>
  );
}
