import { Link } from "react-router-dom";
import { ClientTaskProgress } from "./ClientTaskProgress";
import { clientStageLabel, WorkflowTracker } from "./WorkflowTracker";
import { StatusBadge } from "./ui";

export function OrderCard({
  order,
  href,
  clientFacing = false,
}: {
  order: {
    publicId: string;
    title?: string;
    workflowStage?: string;
    expectedDeliveryDate?: string | null;
    packageSnapshotName?: string;
    requirements?: string;
    tasks?: Array<{ publicId: string; title?: string; status?: string; currentUpdate?: string; statusHistory?: Array<{ id: string; message?: string; toStatus?: string; createdAt: string }> }>;
  };
  href: string;
  clientFacing?: boolean;
}) {
  const stage = clientFacing ? clientStageLabel(order.workflowStage) : order.workflowStage;
  const needsBrief = clientFacing && ["submitted", "requested", "requirements_review", "draft"].includes(order.workflowStage || "");
  const needsReview = clientFacing && ["client_review", "submitted_to_client"].includes(order.workflowStage || "");
  return (
    <article className="rounded-xl border border-[#E1DFE2] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#101D30]">{order.title || order.publicId}</h3>
          <p className="mt-1 text-sm text-[#5B6778]">
            {order.publicId}
            {order.packageSnapshotName ? ` · ${order.packageSnapshotName}` : ""}
            {order.expectedDeliveryDate ? ` · due ${new Date(order.expectedDeliveryDate).toLocaleDateString("en-IN")}` : ""}
          </p>
        </div>
        <StatusBadge value={stage} />
      </div>
      {clientFacing ? <div className="mt-4"><WorkflowTracker kind="client" current={order.workflowStage} compact /></div> : null}
      {needsBrief ? <p className="mt-3 text-sm text-[#163C6D]">Required action: send your brief</p> : null}
      {needsReview ? <p className="mt-3 text-sm text-[#163C6D]">Required action: review delivered files</p> : null}
      {clientFacing ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-medium text-[#101D30]">Tasks in this order</p>
          {(order.tasks || []).length === 0 ? <p className="text-sm text-[#5B6778]">Tasks will appear here when work is created for this order.</p> : (order.tasks || []).map((task) => (
            <ClientTaskProgress key={task.publicId} task={task} compact />
          ))}
        </div>
      ) : null}
      <Link className="mt-4 inline-flex rounded-lg bg-[#163C6D] px-3 py-2 text-sm font-medium text-white" to={href}>View order</Link>
    </article>
  );
}
