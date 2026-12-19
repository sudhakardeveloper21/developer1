export const TASK_STATUSES = [
  "submitted",
  "assigned",
  "in_progress",
  "in_production",
  "quality_check",
  "rejected",
  "submitted_to_client",
  "approved",
  "completed",
  "cancelled",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

const EMPLOYEE_TRANSITIONS: Record<string, string[]> = {
  assigned: ["in_progress"],
  in_progress: ["in_production"],
  in_production: ["quality_check"],
  rejected: ["in_progress", "in_production"],
  review: ["quality_check"],
};

const ADMIN_TRANSITIONS: Record<string, string[]> = {
  submitted: ["assigned"],
  assigned: ["assigned", "in_progress"],
  in_progress: ["in_production", "assigned"],
  in_production: ["quality_check", "assigned"],
  quality_check: ["submitted_to_client", "rejected"],
  review: ["submitted_to_client", "rejected"],
  rejected: ["assigned", "in_production"],
  submitted_to_client: ["approved", "rejected"],
  approved: ["completed"],
};

export function normalizeTaskStatus(status: string) {
  if (status === "review") return "quality_check";
  return status;
}

export function canEmployeeTransition(from: string, to: string) {
  return (EMPLOYEE_TRANSITIONS[from] || []).includes(to);
}

export function canAdminTransition(from: string, to: string) {
  return (ADMIN_TRANSITIONS[from] || []).includes(to) || from === to;
}

export function clientVisibleStatus(status: string) {
  if (status === "quality_check" || status === "review" || status === "rejected") return "in_production";
  return status;
}
