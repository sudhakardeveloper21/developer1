import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  const { taskId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: client } = await supabase
    .from("clients")
    .select("id, org_id")
    .eq("user_id", user.id)
    .single();
  if (!client) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const admin = createAdminClient();

  const { data: task } = await admin
    .from("client_tasks")
    .select("id, status, client_id")
    .eq("id", taskId)
    .eq("client_id", client.id)
    .maybeSingle();

  if (task) {
    if (!["delivered", "awaiting_approval"].includes(task.status)) {
      return NextResponse.json({ error: "Task is not ready for approval" }, { status: 400 });
    }
    await admin
      .from("client_tasks")
      .update({ status: "completed" })
      .eq("id", taskId);
    await admin.from("client_task_activities").insert({
      org_id: client.org_id,
      task_id: taskId,
      visibility: "client",
      message: "Client approved the deliverables.",
      actor_id: user.id,
    });
    revalidatePath("/portal/tasks");
    revalidatePath(`/portal/tasks/${taskId}`);
    return NextResponse.json({ ok: true });
  }

  const { data: order } = await admin
    .from("orders")
    .select("id, stage, client_id")
    .eq("id", taskId)
    .eq("client_id", client.id)
    .maybeSingle();

  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!["delivered"].includes(order.stage)) {
    return NextResponse.json({ error: "Order is not ready for approval" }, { status: 400 });
  }

  await admin
    .from("orders")
    .update({ stage: "approved", approved_at: new Date().toISOString() })
    .eq("id", order.id);

  revalidatePath("/portal/tasks");
  revalidatePath(`/portal/tasks/${taskId}`);
  return NextResponse.json({ ok: true });
}