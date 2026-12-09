import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/constants/roles";
import { hasPermission } from "@/lib/permissions";
import { revalidatePath } from "next/cache";
import { ASSIGNED_STAFF_METADATA_KEY } from "@/lib/tasks/assigned-staff";

export type StaffTaskUpdateInput = {
  status?: string;
  priority?: string;
  dueDate?: string | null;
  producerLabel?: string | null;
  assignedStaffId?: string | null;
  accountManagerId?: string | null;
  creativeDirection?: string | null;
  clientComment?: string | null;
  internalNote?: string | null;
  actorId: string;
  actorRole: AppRole;
  orgId: string;
};

export function canManageTasks(role: AppRole): boolean {
  return (
    hasPermission(role, "tasks.manage") ||
    hasPermission(role, "orders.manage") ||
    hasPermission(role, "*")
  );
}

export async function updateClientTaskAsStaff(taskId: string, input: StaffTaskUpdateInput) {
  if (!canManageTasks(input.actorRole)) {
    throw new Error("Forbidden");
  }

  const admin = createAdminClient();
  const { data: task } = await admin
    .from("client_tasks")
    .select("id, org_id, client_id, status, title, task_number, metadata, clients(user_id)")
    .eq("id", taskId)
    .eq("org_id", input.orgId)
    .single();

  if (!task) throw new Error("Task not found");

  const previousStatus = task.status;
  const patch: Record<string, unknown> = {};
  if (input.status) patch.status = input.status;
  if (input.priority) patch.priority = input.priority;
  if (input.dueDate !== undefined) patch.due_date = input.dueDate;
  if (input.producerLabel !== undefined) patch.producer_label = input.producerLabel;
  if (input.accountManagerId !== undefined) patch.account_manager_id = input.accountManagerId;
  if (input.creativeDirection !== undefined) patch.creative_direction = input.creativeDirection;

  if (input.assignedStaffId !== undefined) {
    const existing =
      task.metadata && typeof task.metadata === "object"
        ? (task.metadata as Record<string, unknown>)
        : {};
    const nextMeta = { ...existing };
    if (input.assignedStaffId) {
      nextMeta[ASSIGNED_STAFF_METADATA_KEY] = input.assignedStaffId;
    } else {
      delete nextMeta[ASSIGNED_STAFF_METADATA_KEY];
    }
    patch.metadata = nextMeta;
    if (!input.producerLabel && input.assignedStaffId) {
      const { data: staffUser } = await admin
        .from("users")
        .select("full_name, email")
        .eq("id", input.assignedStaffId)
        .maybeSingle();
      if (staffUser) {
        patch.producer_label = staffUser.full_name ?? staffUser.email;
      }
    }
  }

  if (Object.keys(patch).length) {
    const { error } = await admin.from("client_tasks").update(patch).eq("id", taskId);
    if (error) throw error;
  }

  const clientEmbed = task.clients as { user_id?: string } | { user_id?: string }[] | null;
  const clientUserId = Array.isArray(clientEmbed) ? clientEmbed[0]?.user_id : clientEmbed?.user_id;

  if (input.clientComment?.trim()) {
    await admin.from("client_task_activities").insert({
      org_id: input.orgId,
      task_id: taskId,
      visibility: "client",
      message: input.clientComment.trim(),
      previous_status: input.status ? previousStatus : null,
      new_status: input.status ?? null,
      actor_id: input.actorId,
    });
  }

  if (input.internalNote?.trim()) {
    await admin.from("client_task_activities").insert({
      org_id: input.orgId,
      task_id: taskId,
      visibility: "internal",
      message: input.internalNote.trim(),
      previous_status: input.status ? previousStatus : null,
      new_status: input.status ?? null,
      actor_id: input.actorId,
    });
  }

  if (input.status && input.status !== previousStatus) {
    await admin.from("client_task_activities").insert({
      org_id: input.orgId,
      task_id: taskId,
      visibility: "client",
      message: `Status updated to ${String(input.status).replace(/_/g, " ")}.`,
      previous_status: previousStatus,
      new_status: input.status,
      actor_id: input.actorId,
    });

    if (clientUserId) {
      await admin.from("notifications").insert({
        org_id: input.orgId,
        user_id: clientUserId,
        title: "Task status updated",
        body: `${task.task_number}: ${task.title}`,
        link: `/portal/tasks/${taskId}`,
      });
    }
  }

  revalidatePath("/portal/tasks");
  revalidatePath(`/portal/tasks/${taskId}`);
  revalidatePath("/crm/tasks");
  revalidatePath(`/crm/tasks/${taskId}`);
}