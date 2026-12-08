import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fetchClientTaskDetail } from "@/lib/services/client-tasks";
import { TaskDetailClient, type TaskDetailProps } from "@/components/portal/tasks/task-detail-client";
import { progressIndexFromOrderStage, progressIndexFromTaskStatus } from "@/lib/tasks/progress";

export default async function PortalTaskDetailPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = await params;
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!client) return <p className="text-sm">Client profile not found.</p>;

  const detail = await fetchClientTaskDetail(taskId, client.id);
  if (!detail) return <p className="text-sm">Task not found.</p>;

  let task: TaskDetailProps;

  if (detail.type === "client_task") {
    const row = detail.row;
    const attachments = (row.client_task_attachments ?? []).map(
      (a: {
        id: string;
        file_name: string;
        storage_path: string;
      }) => ({
        id: a.id,
        fileName: a.file_name,
        storagePath: a.storage_path,
      }),
    );
    const activities = (row.client_task_activities ?? [])
      .filter((a: { visibility: string }) => a.visibility === "client")
      .map((a: { id: string; message: string; created_at: string }) => ({
        id: a.id,
        message: a.message,
        createdAt: a.created_at,
      }));

    task = {
      id: row.id,
      source: "client_task",
      taskNumber: row.task_number,
      title: row.title,
      status: row.status,
      progressIndex: progressIndexFromTaskStatus(row.status),
      revisionRequested: row.status === "revision_requested",
      description: row.description,
      serviceName: row.service_name,
      packageName: row.package_name,
      submittedAt: row.submitted_at,
      dueDate: row.due_date,
      producerLabel: row.producer_label,
      creativeDirection: row.creative_direction,
      revisionLimit: row.revision_limit,
      revisionsUsed: row.revisions_used,
      referenceLinks: Array.isArray(row.reference_links) ? (row.reference_links as string[]) : [],
      attachments,
      activities,
      deliverables: [],
      revisions: [],
    };
  } else {
    const order = detail.order;
    const snap = Array.isArray(order.order_snapshots) ? order.order_snapshots[0] : order.order_snapshots;
    const brief = Array.isArray(order.briefs) ? order.briefs[0] : order.briefs;
    const form = (brief?.form_data ?? {}) as { creative_route?: string };
    const deliverables = (order.deliverables ?? [])
      .filter((d: { client_visible: boolean }) => d.client_visible)
      .map((d: { id: string; title: string; status: string }) => ({
        id: d.id,
        title: d.title,
        status: d.status,
      }));
    const revisions = (order.revisions ?? []).map(
      (r: { id: string; notes: string; created_at: string }) => ({
        id: r.id,
        notes: r.notes,
        createdAt: r.created_at,
      }),
    );

    task = {
      id: order.id,
      source: "order",
      taskNumber: order.order_number,
      title: snap?.package_name ? `${snap.package_name} production` : order.order_number,
      status: order.stage,
      progressIndex: progressIndexFromOrderStage(order.stage),
      revisionRequested: false,
      description: null,
      serviceName: "Brand production",
      packageName: snap?.package_name ?? null,
      submittedAt: order.created_at,
      dueDate: order.due_date,
      producerLabel: "Content Club production team",
      creativeDirection: form.creative_route ?? null,
      revisionLimit: snap?.revision_limit ?? 1,
      revisionsUsed: order.revisions_used ?? 0,
      referenceLinks: [],
      attachments: [],
      activities: [],
      deliverables,
      revisions,
    };
  }

  return <TaskDetailClient task={task} />;
}