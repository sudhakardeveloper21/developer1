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

const TASK_MAP: Record<string, string> = {
  draft: "submitted",
  review: "quality_check",
};

export function WorkflowTracker({ current, dates, kind = "order" }: { current?: string; dates?: Record<string, string>; kind?: "order" | "task" }) {
  const raw = current || "submitted";
  const stages = kind === "task"
    ? (raw === "rejected" ? REJECTED_TASK_STAGES : TASK_STAGES)
    : ORDER_STAGES;
  const normalized = kind === "task" ? (TASK_MAP[raw] || raw) : (ORDER_MAP[raw] || raw);
  const index = Math.max(stages.findIndex(([key]) => key === normalized), 0);
  const complete = index;
  return (
    <div>
      <p className="mb-3 text-xs text-[#64748B]">{complete} of {stages.length - 1} stages completed · current stage {stages[index][1]}</p>
      <ol className="hidden items-start gap-0 md:flex">
        {stages.map(([key, label], stageIndex) => {
          const state = stageIndex < index ? "Complete" : stageIndex === index ? "Current" : "Pending";
          return (
            <li key={key} className="relative flex flex-1 flex-col items-center text-center">
              {stageIndex < stages.length - 1 ? <span className={`absolute left-1/2 top-3 h-0.5 w-full ${stageIndex < index ? "bg-[#163C6D]" : "bg-[#E2E8F0]"}`} /> : null}
              <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border text-[10px] ${stageIndex < index ? "border-[#163C6D] bg-[#163C6D] text-white" : stageIndex === index ? "border-[#6E95D1] bg-[#F6EDED] text-[#163C6D]" : "border-[#E2E8F0] bg-white text-[#64748B]"}`}>
                {stageIndex < index ? <Check size={12} /> : stageIndex + 1}
              </span>
              <p className="mt-2 text-[11px] font-medium text-[#0F172A]">{label}</p>
              <p className="text-[10px] uppercase tracking-wide text-[#64748B]">{state}</p>
              {dates?.[key] ? <p className="text-[10px] text-[#64748B]">{dates[key]}</p> : null}
            </li>
          );
        })}
      </ol>
      <ol className="space-y-3 md:hidden">
        {stages.map(([key, label], stageIndex) => (
          <li key={key} className="flex gap-3">
            <span className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${stageIndex < index ? "bg-[#163C6D] text-white" : stageIndex === index ? "bg-[#F6EDED] text-[#163C6D]" : "bg-[#E2E8F0] text-[#64748B]"}`}>{stageIndex + 1}</span>
            <div>
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-[#64748B]">{stageIndex < index ? "Complete" : stageIndex === index ? "Current" : "Pending"}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
