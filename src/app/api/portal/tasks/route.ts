import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createHash } from "crypto";

const bodySchema = z.object({
  title: z.string().min(1).max(200),
  packageRef: z.string().uuid().nullable().optional(),
  category: z.string().max(120).nullable().optional(),
  description: z.string().max(8000).nullable().optional(),
  expectedDeliverables: z.string().max(4000).nullable().optional(),
  preferredDeliveryDate: z.string().nullable().optional(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  referenceLinks: z.array(z.string().min(8).max(2000)).max(20).default([]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("users")
    .select("id, org_id, role")
    .eq("id", user.id)
    .single();
  if (!profile || profile.role !== "client") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", user.id)
    .single();
  if (!client) return NextResponse.json({ error: "Client profile missing" }, { status: 400 });

  const idem = createHash("sha256")
    .update(`${client.id}:${parsed.data.title}:${Date.now().toString().slice(0, -4)}`)
    .digest("hex")
    .slice(0, 24);

  const { data: recent } = await supabase
    .from("client_tasks")
    .select("id, task_number, metadata")
    .eq("client_id", client.id)
    .eq("title", parsed.data.title)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString())
    .maybeSingle();

  if (recent) {
    return NextResponse.json({
      taskId: recent.id,
      taskNumber: recent.task_number,
      duplicate: true,
    });
  }

  const { data: taskNumber, error: numErr } = await supabase.rpc("next_client_task_number");
  if (numErr || !taskNumber) {
    return NextResponse.json(
      {
        error:
          numErr?.message ??
          "Task numbering unavailable. Apply migration 20251208180000_client_tasks.sql.",
      },
      { status: 503 },
    );
  }

  let serviceName: string | null = null;
  let packageName: string | null = null;
  if (parsed.data.packageRef) {
    const { data: pkg } = await supabase
      .from("packages")
      .select("name, category_id")
      .eq("id", parsed.data.packageRef)
      .maybeSingle();
    if (pkg) {
      packageName = pkg.name;
      if (pkg.category_id) {
        const { data: cat } = await supabase
          .from("service_categories")
          .select("name")
          .eq("id", pkg.category_id)
          .maybeSingle();
        serviceName = cat?.name ?? null;
      }
    }
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("client_tasks")
    .insert({
      org_id: profile.org_id,
      client_id: client.id,
      task_number: taskNumber,
      title: parsed.data.title,
      service_name: serviceName ?? "Custom request",
      package_name: packageName,
      package_id: parsed.data.packageRef ?? null,
      order_id: null,
      category: parsed.data.category,
      description: parsed.data.description,
      expected_deliverables: parsed.data.expectedDeliverables,
      priority: parsed.data.priority,
      reference_links: parsed.data.referenceLinks,
      preferred_delivery_date: parsed.data.preferredDeliveryDate || null,
      due_date: parsed.data.preferredDeliveryDate || null,
      producer_label: "Content Club production team",
      status: "submitted",
      metadata: { idempotency_key: idem },
    })
    .select("id, task_number")
    .single();

  if (insertErr || !inserted) {
    return NextResponse.json({ error: insertErr?.message ?? "Insert failed" }, { status: 400 });
  }

  await supabase.from("client_task_activities").insert({
    org_id: profile.org_id,
    task_id: inserted.id,
    visibility: "client",
    message: `Task ${taskNumber} submitted from the client portal.`,
    actor_id: profile.id,
  });

  revalidatePath("/portal/tasks");
  revalidatePath("/crm/tasks");

  return NextResponse.json({ taskId: inserted.id, taskNumber: inserted.task_number });
}