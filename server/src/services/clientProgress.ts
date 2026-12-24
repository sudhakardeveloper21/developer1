import { clientVisibleStatus } from "./taskWorkflow.js";

export function clientTaskUpdate(status: string) {
  const value = clientVisibleStatus(status);
  if (value === "submitted" || value === "draft") return "Task created";
  if (value === "assigned") return "Task moved to the production team";
  if (value === "in_progress") return "Production team started this task";
  if (value === "in_production") return "Work is in production";
  if (value === "quality_check") return "Task moved to quality check";
  if (value === "rejected") return "Quality check sent this task back for corrections";
  if (value === "submitted_to_client") return "Files are ready for your review";
  if (value === "approved") return "You approved this task";
  if (value === "completed") return "Task completed";
  if (value === "cancelled") return "Task cancelled";
  return value.replace(/_/g, " ");
}

export function clientOrderStageFromTasks(workflowStage: string | undefined, tasks: Array<{ status: string }>) {
  if (!tasks.length) return workflowStage || "submitted";
  const statuses = tasks.map((task) => clientVisibleStatus(task.status));
  if (statuses.every((status) => ["approved", "completed"].includes(status))) return "completed";
  if (statuses.some((status) => status === "submitted_to_client")) return "submitted_to_client";
  if (statuses.some((status) => status === "quality_check")) return "quality_check";
  if (statuses.some((status) => ["assigned", "in_progress", "in_production", "rejected"].includes(status))) return "in_production";
  return workflowStage || "submitted";
}

export function clientSafeTask(task: {
  publicId: string;
  title: string;
  description?: string;
  status: string;
  expectedDeliveryDate?: Date | string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  assignedEmployeeId?: string | null;
  order?: { publicId?: string } | null;
  statusHistory?: Array<{ id: string; fromStatus?: string; toStatus: string; createdAt: Date | string }>;
}) {
  const status = clientVisibleStatus(task.status);
  return {
    publicId: task.publicId,
    title: task.title,
    description: task.description || "",
    status,
    expectedDeliveryDate: task.expectedDeliveryDate || null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    assigned: Boolean(task.assignedEmployeeId),
    currentUpdate: clientTaskUpdate(status),
    orderPublicId: task.order?.publicId || "",
    statusHistory: (task.statusHistory || []).map((item) => ({
      id: item.id,
      fromStatus: clientVisibleStatus(item.fromStatus || ""),
      toStatus: clientVisibleStatus(item.toStatus),
      message: clientTaskUpdate(item.toStatus),
      createdAt: item.createdAt,
    })),
  };
}
