import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_PREFIXES = [
  "application/pdf",
  "application/vnd.",
  "application/msword",
  "application/vnd.openxmlformats-officedocument",
  "text/csv",
  "text/plain",
  "image/",
  "video/",
];

function allowedMime(mime: string) {
  return ALLOWED_PREFIXES.some((p) => mime.startsWith(p)) || mime === "text/plain";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData();
  const taskId = form.get("taskId");
  if (typeof taskId !== "string") {
    return NextResponse.json({ error: "taskId required" }, { status: 400 });
  }

  const { data: task } = await supabase
    .from("client_tasks")
    .select("id, org_id, client_id")
    .eq("id", taskId)
    .single();
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ ok: true, uploaded: 0 });

  const uploaded: string[] = [];

  for (const file of files) {
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: `${file.name} exceeds 10MB` }, { status: 400 });
    }
  }

  for (const file of files) {
    const mime = file.type || "application/octet-stream";
    if (!allowedMime(mime)) {
      return NextResponse.json({ error: `File type not allowed: ${file.name}` }, { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${user.id}/tasks/${taskId}/${Date.now()}-${safeName}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: upErr } = await supabase.storage.from("private-uploads").upload(path, buffer, {
      contentType: mime,
      upsert: false,
    });
    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 400 });
    }

    const { error: rowErr } = await supabase.from("client_task_attachments").insert({
      org_id: task.org_id,
      task_id: task.id,
      storage_path: path,
      file_name: file.name,
      mime_type: mime,
      size_bytes: file.size,
      uploaded_by: user.id,
    });
    if (rowErr) {
      return NextResponse.json({ error: rowErr.message }, { status: 400 });
    }
    uploaded.push(path);
  }

  return NextResponse.json({ ok: true, uploaded: uploaded.length });
}