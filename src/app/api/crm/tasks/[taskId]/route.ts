import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { canManageTasks, updateClientTaskAsStaff } from "@/lib/services/task-workflow";
import { createClient } from "@/lib/supabase/server";

const patchSchema = z.object({
  status: z.string().optional(),
  priority: z.enum(["low", "normal", "high"]).optional(),
  dueDate: z.string().nullable().optional(),
  producerLabel: z.string().nullable().optional(),
  assignedStaffId: z.string().uuid().nullable().optional(),
  accountManagerId: z.string().uuid().nullable().optional(),
  creativeDirection: z.string().nullable().optional(),
  clientComment: z.string().max(4000).nullable().optional(),
  internalNote: z.string().max(4000).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  const profile = await requireStaff();
  if (!canManageTasks(profile.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { taskId } = await context.params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_tasks")
    .select(
      `
      *,
      clients ( id, business_name, contact_email, user_id ),
      client_task_attachments ( id, file_name, storage_path, mime_type, size_bytes, created_at ),
      client_task_activities ( id, message, visibility, previous_status, new_status, created_at, actor_id )
    `,
    )
    .eq("id", taskId)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ task: data });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  const profile = await requireStaff();
  if (!canManageTasks(profile.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { taskId } = await context.params;

  try {
    await updateClientTaskAsStaff(taskId, {
      ...parsed.data,
      actorId: profile.id,
      actorRole: profile.role,
      orgId: profile.orgId,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed" },
      { status: 400 },
    );
  }
}