import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { setBriefSubmitted } from "@/lib/services/orders";
import { relationOne } from "@/lib/utils";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: orderId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const submit = Boolean(body.submit);
  delete body.submit;

  const { data: order } = await supabase
    .from("orders")
    .select("org_id, client_id, clients!inner(user_id)")
    .eq("id", orderId)
    .single();

  const clientUserId = relationOne(
    order?.clients as { user_id: string } | { user_id: string }[] | null | undefined,
  )?.user_id;
  if (clientUserId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await supabase
    .from("briefs")
    .upsert(
      {
        org_id: order!.org_id,
        order_id: orderId,
        form_data: body,
        status: submit ? "submitted" : "draft",
        submitted_at: submit ? new Date().toISOString() : null,
      },
      { onConflict: "order_id" },
    );

  if (submit) {
    await setBriefSubmitted(orderId, order!.org_id);
  }

  return NextResponse.json({ ok: true });
}