export const TASK_PROGRESS_STAGES = [
  { key: "task_submitted", label: "Task submitted" },
  { key: "brief_complete", label: "Brief complete" },
  { key: "brief_checked", label: "Brief checked" },
  { key: "queued", label: "Queued" },
  { key: "in_production", label: "In production" },
  { key: "quality_check", label: "Quality check" },
  { key: "delivered", label: "Delivered" },
  { key: "approved", label: "Approved" },
] as const;

const STATUS_TO_INDEX: Record<string, number> = {
  submitted: 0,
  under_review: 0,
  brief_complete: 1,
  brief_checked: 2,
  queued: 3,
  in_production: 4,
  quality_check: 5,
  awaiting_approval: 6,
  delivered: 6,
  revision_requested: 6,
  completed: 7,
  approved: 7,
};

/** Maps CRM order_stage to client task progress index. */
const ORDER_STAGE_TO_INDEX: Record<string, number> = {
  paid: 0,
  brief_complete: 1,
  brief_checked: 2,
  queued: 3,
  in_production: 4,
  quality_check: 5,
  delivered: 6,
  approved: 7,
};

export function progressIndexFromTaskStatus(status: string): number {
  return STATUS_TO_INDEX[status] ?? 0;
}

export function progressIndexFromOrderStage(stage: string): number {
  return ORDER_STAGE_TO_INDEX[stage] ?? 0;
}

export function statusBadgeLabel(status: string, revisionRequested?: boolean): string {
  if (revisionRequested || status === "revision_requested") return "Revision requested";
  const map: Record<string, string> = {
    submitted: "Submitted",
    under_review: "Under review",
    brief_complete: "Brief complete",
    brief_checked: "Brief checked",
    queued: "Queued",
    in_production: "In production",
    quality_check: "Quality check",
    awaiting_approval: "Awaiting approval",
    delivered: "Delivered",
    completed: "Completed",
    revision_requested: "Revision requested",
    paid: "Submitted",
    approved: "Completed",
  };
  return map[status] ?? status.replace(/_/g, " ");
}

export type ProgressSegmentState = "done" | "current" | "pending";

export function segmentStates(activeIndex: number): ProgressSegmentState[] {
  return TASK_PROGRESS_STAGES.map((_, i) => {
    if (i < activeIndex) return "done";
    if (i === activeIndex) return "current";
    return "pending";
  });
}