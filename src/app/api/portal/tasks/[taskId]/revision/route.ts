import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestRevision } from "@/lib/services/orders";

const schema = z.object({ notes: z.string().min(3).max(4000) });

export async function POST(
  request: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  const { taskId } = await context.params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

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
    .select("id, revision_limit, revisions_used, client_id, status")
    .eq("id", taskId)
    .eq("client_id", client.id)
    .maybeSingle();

  if (task) {
    if ((task.revisions_used ?? 0) >= (task.revision_limit ?? 0)) {
      return NextResponse.json({ error: "Revision limit exhausted" }, { status: 400 });
    }
    await admin
      .from("client_tasks")
      .update({
        status: "revision_requested",
        revisions_used: (task.revisions_used ?? 0) + 1,
      })
      .eq("id", taskId);
    await admin.from("client_task_activities").insert({
      org_id: client.org_id,
      task_id: taskId,
      visibility: "client",
      message: `Revision requested: ${parsed.data.notes}`,
      actor_id: user.id,
    });
    revalidatePath("/portal/tasks");
    revalidatePath(`/portal/tasks/${taskId}`);
    return NextResponse.json({ ok: true });
  }

  try {
    await requestRevision(taskId, client.org_id, parsed.data.notes, user.id);
    revalidatePath("/portal/tasks");
    revalidatePath(`/portal/tasks/${taskId}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not request revision" },
      { status: 400 },
    );
  }
}