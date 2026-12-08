import { createClient } from "@/lib/supabase/server";
import type { ClientTaskView, MonthlyPackView } from "@/lib/tasks/types";
import {
  progressIndexFromOrderStage,
  progressIndexFromTaskStatus,
} from "@/lib/tasks/progress";
import { formatScheduleDate } from "@/lib/tasks/format";

function isMissingTableError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.message?.includes("client_tasks") ||
    error.code === "PGRST205"
  );
}

export async function fetchClientTaskBoard(clientId: string) {
  const supabase = await createClient();

  const { data: taskRows, error: tasksError } = await supabase
    .from("client_tasks")
    .select(
      "id, task_number, title, service_name, package_name, order_id, status, kind, creative_direction, revision_limit, revisions_used, producer_label, account_manager_id, submitted_at, due_date, description",
    )
    .eq("client_id", clientId)
    .neq("kind", "monthly_pack")
    .order("submitted_at", { ascending: false });

  const tasksTableReady = !isMissingTableError(tasksError);

  const { data: orders } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, stage, due_date, created_at, revisions_used,
      producer_id, account_manager_id,
      order_snapshots ( package_name, revision_limit ),
      briefs ( form_data )
    `,
    )
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  const linkedOrderIds = new Set(
    tasksTableReady ? (taskRows ?? []).map((t) => t.order_id).filter(Boolean) : [],
  );

  const orderNumberById = new Map((orders ?? []).map((o) => [o.id, o.order_number]));

  const tasks: ClientTaskView[] = [];

  for (const row of tasksTableReady ? taskRows ?? [] : []) {
    tasks.push({
      id: row.id,
      taskNumber: row.task_number,
      title: row.title,
      serviceName: row.service_name,
      packageName: row.package_name,
      orderId: row.order_id,
      orderNumber: row.order_id ? orderNumberById.get(row.order_id) ?? null : null,
      status: row.status,
      kind: row.kind,
      creativeDirection: row.creative_direction,
      revisionLimit: row.revision_limit,
      revisionsUsed: row.revisions_used,
      producerLabel: row.producer_label,
      accountManagerName: null,
      submittedAt: row.submitted_at,
      dueDate: row.due_date,
      description: row.description,
      source: "client_task",
      progressIndex: progressIndexFromTaskStatus(row.status),
      revisionRequested: row.status === "revision_requested",
    });
  }

  for (const o of orders ?? []) {
    if (linkedOrderIds.has(o.id)) continue;
    const snap = Array.isArray(o.order_snapshots) ? o.order_snapshots[0] : o.order_snapshots;
    const brief = Array.isArray(o.briefs) ? o.briefs[0] : o.briefs;
    const form = (brief?.form_data ?? {}) as { creative_route?: string; brand_story?: string };
    tasks.push({
      id: o.id,
      taskNumber: o.order_number.replace(/^ORD-/, "CC-TSK-") || o.order_number,
      title: snap?.package_name ? `${snap.package_name} production` : o.order_number,
      serviceName: "Brand production",
      packageName: snap?.package_name ?? null,
      orderId: o.id,
      orderNumber: o.order_number,
      status: o.stage,
      kind: "one_off",
      creativeDirection: form.creative_route ?? form.brand_story ?? null,
      revisionLimit: snap?.revision_limit ?? 1,
      revisionsUsed: o.revisions_used ?? 0,
      producerLabel: "Content Club production team",
      accountManagerName: null,
      submittedAt: o.created_at,
      dueDate: o.due_date,
      description: null,
      source: "order",
      progressIndex: progressIndexFromOrderStage(o.stage),
      revisionRequested: false,
    });
  }

  tasks.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  const monthlyPacks = await fetchMonthlyPacks(clientId);

  return { tasks, monthlyPacks, tasksTableReady };
}

export async function fetchClientPurchasedPackages(clientId: string) {
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("package_id, order_snapshots(package_name)")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  const options: { id: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const o of orders ?? []) {
    if (!o.package_id) continue;
    if (seen.has(o.package_id)) continue;
    seen.add(o.package_id);
    const snap = Array.isArray(o.order_snapshots) ? o.order_snapshots[0] : o.order_snapshots;
    options.push({
      id: o.package_id,
      label: snap?.package_name ?? "Purchased package",
    });
  }
  return options;
}

async function fetchMonthlyPacks(clientId: string): Promise<MonthlyPackView[]> {
  const supabase = await createClient();
  const { data: subs } = await supabase
    .from("subscriptions")
    .select("id, metadata, package_id")
    .eq("client_id", clientId)
    .eq("status", "active");

  const packs: MonthlyPackView[] = [];

  for (const sub of subs ?? []) {
    let pkgName = "Creative Lite";
    let months = 3;
    if (sub.package_id) {
      const { data: pkg } = await supabase
        .from("packages")
        .select("name, subscription_config")
        .eq("id", sub.package_id)
        .maybeSingle();
      if (pkg) {
        pkgName = pkg.name;
        const cfg = pkg.subscription_config as { months?: number } | null;
        months = cfg?.months ?? 3;
      }
    }
    const { data: items } = await supabase
      .from("content_calendar_items")
      .select("id, planned_date, content_type, caption")
      .eq("subscription_id", sub.id)
      .order("planned_date", { ascending: true });

    if (!items?.length) continue;

    const visible = items.slice(0, 4);
    const more = Math.max(0, items.length - visible.length);
    const meta = sub.metadata as { month_label?: string; month_index?: number } | null;

    packs.push({
      subscriptionId: sub.id,
      title: `${pkgName} · ${meta?.month_label ?? "Monthly pack"}`,
      subtitle: `Month ${meta?.month_index ?? 1} of ${months} · ${items.length} pieces`,
      approvalLabel: `Approve ${meta?.month_label ?? "calendar"}`,
      approvalDeadline: "Please approve by the date shown in your service agreement.",
      items: visible.map((it) => ({
        id: it.id,
        dateLabel: formatScheduleDate(it.planned_date),
        title: it.caption?.slice(0, 48) ?? "Scheduled post",
        format: it.content_type ?? "static",
        href: `/portal/calendar?item=${it.id}`,
      })),
      moreCount: more,
      calendarHref: `/portal/calendar?subscription=${sub.id}`,
    });
  }

  return packs;
}

export async function fetchClientTaskDetail(taskId: string, clientId: string) {
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("client_tasks")
    .select(
      `
      id, task_number, title, service_name, package_name, order_id, status, kind,
      creative_direction, revision_limit, revisions_used, producer_label,
      description, submitted_at, due_date, reference_links,
      client_task_attachments ( id, file_name, storage_path, mime_type, size_bytes, created_at ),
      client_task_activities ( id, message, created_at, visibility )
    `,
    )
    .eq("id", taskId)
    .eq("client_id", clientId)
    .maybeSingle();

  if (row) {
    return {
      type: "client_task" as const,
      row,
      progressIndex: progressIndexFromTaskStatus(row.status),
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, stage, due_date, created_at, revisions_used,
      order_snapshots ( package_name, revision_limit ),
      briefs ( form_data, submitted_at ),
      deliverables ( id, title, status, client_visible, created_at ),
      revisions ( id, notes, status, created_at )
    `,
    )
    .eq("id", taskId)
    .eq("client_id", clientId)
    .maybeSingle();

  if (order) {
    return {
      type: "order" as const,
      order,
      progressIndex: progressIndexFromOrderStage(order.stage),
    };
  }

  return null;
}