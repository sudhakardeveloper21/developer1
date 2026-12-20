export const ORDER_TRANSITIONS: Record<string, string[]> = {
  submitted: ["requirements_review"],
  requirements_review: ["assigned", "submitted"],
  assigned: ["production", "requirements_review"],
  production: ["quality_review", "assigned"],
  quality_review: ["client_review", "production"],
  client_review: ["final_delivery", "quality_review"],
  final_delivery: ["completed", "client_review"],
  completed: [],
};

export const LIFECYCLE_STAGES = [
  "requested",
  "approved_for_work",
  "paid",
  "brief_complete",
  "brief_checked",
  "queued",
  "in_production",
  "qa",
  "delivered",
  "approved",
];

export function permittedOrderStages(role: string, current: string): string[] {
  const next = ORDER_TRANSITIONS[current] || [];
  if (role === "SUPER_ADMIN" || role === "STUDIO_MANAGER") return next;
  if (role === "ACCOUNT_MANAGER") return next.filter((stage) => ["requirements_review", "assigned", "client_review"].includes(stage));
  if (role === "PRODUCER") return next.filter((stage) => ["production", "quality_review"].includes(stage));
  if (role === "QUALITY_ANALYST") return next.filter((stage) => ["quality_review", "client_review"].includes(stage));
  if (role === "CLIENT") return next.filter((stage) => ["client_review", "final_delivery"].includes(stage));
  return [];
}

export const TASK_STATUSES = ["draft", "submitted", "in_production", "review", "completed", "cancelled"];
