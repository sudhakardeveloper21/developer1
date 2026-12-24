import { Check } from "lucide-react";

const ORDER_STAGES = [
  ["submitted", "Submitted"],
  ["requirements_review", "Requirements Review"],
  ["assigned", "Assigned"],
  ["production", "Production"],
  ["quality_review", "Quality Review"],
  ["client_review", "Client Review"],
  ["final_delivery", "Final Delivery"],
  ["completed", "Completed"],
] as const;

const CLIENT_STAGES = [
  ["brief", "Brief received"],
  ["production", "In production"],
  ["quality", "Quality check"],
  ["review", "Ready for your review"],
  ["delivered", "Delivered"],
] as const;

const CLIENT_TASK_STAGES = [
  ["submitted", "Task created"],
  ["assigned", "Assigned to team"],
  ["in_production", "In production"],
  ["quality_check", "Quality check"],
  ["submitted_to_client", "Ready for your review"],
  ["completed", "Completed"],
] as const;

const REJECTED_CLIENT_TASK_STAGES = [
  ["submitted", "Task created"],
  ["assigned", "Assigned to team"],
  ["in_production", "In production"],
  ["quality_check", "Quality check"],
  ["rejected", "Returned for corrections"],
] as const;

const TASK_STAGES = [
  ["submitted", "Submitted"],
  ["assigned", "Assigned"],
  ["in_progress", "In Progress"],
  ["in_production", "In Production"],
  ["quality_check", "Quality Check"],
  ["submitted_to_client", "Submitted to Client"],
  ["approved", "Approved"],
  ["completed", "Completed"],
] as const;

const REJECTED_TASK_STAGES = [
  ["submitted", "Submitted"],
  ["assigned", "Assigned"],
  ["in_progress", "In Progress"],
  ["in_production", "In Production"],
  ["quality_check", "Quality Check"],
  ["rejected", "Rejected"],
] as const;

const ORDER_MAP: Record<string, string> = {
  draft: "submitted",
  submitted: "submitted",
  assigned: "assigned",
  in_progress: "assigned",
  in_production: "production",
  quality_check: "quality_review",
  review: "quality_review",
  rejected: "production",
  submitted_to_client: "client_review",
  approved: "final_delivery",
  completed: "completed",
  cancelled: "submitted",
};

const CLIENT_MAP: Record<string, string> = {
  draft: "brief",
  submitted: "brief",
  requested: "brief",
  requirements_review: "brief",
  assigned: "production",
  in_progress: "production",
  in_production: "production",
  production: "production",
  quality_check: "quality",
  quality_review: "quality",
  review: "quality",
  rejected: "production",
  submitted_to_client: "review",
  client_review: "review",
  approved: "delivered",
  final_delivery: "delivered",
  delivered: "delivered",
  completed: "delivered",
};

export function clientStageLabel(current?: string) {
  const key = CLIENT_MAP[current || "submitted"] || "brief";
  return CLIENT_STAGES.find(([stage]) => stage === key)?.[1] || "Brief received";
}

const TASK_MAP: Record<string, string> = {
  draft: "submitted",
  review: "quality_check",
};

const CLIENT_TASK_MAP: Record<string, string> = {
  draft: "submitted",
  submitted: "submitted",
  assigned: "assigned",
  in_progress: "assigned",
  in_production: "in_production",
  quality_check: "quality_check",
  review: "quality_check",
  rejected: "rejected",
  submitted_to_client: "submitted_to_client",
  approved: "completed",
  completed: "completed",
  cancelled: "submitted",
};

export function clientTaskLabel(current?: string) {
  const key = CLIENT_TASK_MAP[current || "submitted"] || "submitted";
  const stages = current === "rejected" ? REJECTED_CLIENT_TASK_STAGES : CLIENT_TASK_STAGES;
  return stages.find(([stage]) => stage === key)?.[1] || "Task created";
}

export function WorkflowTracker({ current, dates, kind = "order", compact = false }: { current?: string; dates?: Record<string, string>; kind?: "order" | "task" | "client" | "clientTask"; compact?: boolean }) {
  const raw = current || "submitted";
  const stages = kind === "task"
    ? (raw === "rejected" ? REJECTED_TASK_STAGES : TASK_STAGES)
    : kind === "clientTask"
      ? (raw === "rejected" ? REJECTED_CLIENT_TASK_STAGES : CLIENT_TASK_STAGES)
      : kind === "client"
        ? CLIENT_STAGES
        : ORDER_STAGES;
  const normalized = kind === "task" ? (TASK_MAP[raw] || raw) : kind === "clientTask" ? (CLIENT_TASK_MAP[raw] || "submitted") : kind === "client" ? (CLIENT_MAP[raw] || "brief") : (ORDER_MAP[raw] || raw);
  const index = Math.max(stages.findIndex(([key]) => key === normalized), 0);
  return (
    <div>
      {compact ? null : <p className="mb-3 text-xs text-[#5B6778]">{index} of {stages.length - 1} stages completed · current stage {stages[index][1]}</p>}
      <ol className="hidden items-start gap-2 md:flex">
        {stages.map(([key, label], stageIndex) => {
          const done = stageIndex < index;
          const currentStage = stageIndex === index;
          return (
            <li key={key} className="min-w-0 flex-1">
              <span className={`block h-1.5 rounded-full ${done || currentStage ? "bg-[#163C6D]" : "bg-[#E1DFE2]"} ${currentStage ? "bg-[#6E95D1]" : ""}`} />
              <p className={`mt-2 text-[11px] font-medium ${currentStage ? "text-[#163C6D]" : "text-[#101D30]"}`}>{label}</p>
              {dates?.[key] ? <p className="text-[10px] text-[#5B6778]">{dates[key]}</p> : null}
            </li>
          );
        })}
      </ol>
      <ol className="space-y-3 md:hidden">
        {stages.map(([key, label], stageIndex) => (
          <li key={key} className="flex gap-3">
            <span className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${stageIndex < index ? "bg-[#163C6D] text-white" : stageIndex === index ? "bg-[#DCE5F5] text-[#163C6D]" : "bg-[#E1DFE2] text-[#5B6778]"}`}>
              {stageIndex < index ? <Check size={12} /> : stageIndex + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-[#5B6778]">{stageIndex < index ? "Complete" : stageIndex === index ? "Current" : "Pending"}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
