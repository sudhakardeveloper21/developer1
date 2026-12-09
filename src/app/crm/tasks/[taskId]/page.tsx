import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canManageTasks } from "@/lib/services/task-workflow";
import { canAdministerStaffAccounts } from "@/lib/permissions";
import { assignedStaffIdFromMetadata } from "@/lib/tasks/assigned-staff";
import { isHiddenStaffAppRole } from "@/lib/services/staff-role-catalog";
import type { AppRole } from "@/lib/constants/roles";
import { CrmTaskWorkspace } from "@/components/crm/crm-task-workspace";
import { redirect } from "next/navigation";

export default async function CrmTaskDetailPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const profile = await requireStaff();
  if (!canManageTasks(profile.role)) {
    redirect("/crm");
  }

  const { taskId } = await params;
  const supabase = await createClient();
  const { data: task, error } = await supabase
    .from("client_tasks")
    .select(
      `
      id, task_number, title, status, priority, due_date, producer_label, description, metadata,
      clients ( business_name, contact_email ),
      client_task_activities ( id, message, visibility, previous_status, new_status, created_at )
    `,
    )
    .eq("id", taskId)
    .single();

  if (error || !task) {
    return <p className="text-sm text-brand-dark/70">Task not found or client_tasks migration not applied.</p>;
  }

  const canAssignStaff = canAdministerStaffAccounts(profile.role);

  let staffOptions: { id: string; label: string }[] = [];
  if (canAssignStaff) {
    const { data: staffRows } = await supabase
      .from("users")
      .select("id, full_name, email, role")
      .eq("org_id", profile.orgId)
      .eq("is_active", true)
      .neq("role", "client");
    staffOptions =
      staffRows
        ?.filter((u) => !isHiddenStaffAppRole(u.role as AppRole))
        .map((u) => ({
          id: u.id,
          label: u.full_name?.trim() ? u.full_name : u.email,
        })) ?? [];
  }

  const assignedStaffId = assignedStaffIdFromMetadata(task.metadata);

  const client = Array.isArray(task.clients) ? task.clients[0] : task.clients;
  const activities = Array.isArray(task.client_task_activities)
    ? task.client_task_activities
    : task.client_task_activities ?? [];

  return (
    <CrmTaskWorkspace
      canAssignStaff={canAssignStaff}
      staffOptions={staffOptions}
      assignedStaffId={assignedStaffId}
      task={{
        ...task,
        clients: client ?? null,
        client_task_activities: activities.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
      }}
    />
  );
}