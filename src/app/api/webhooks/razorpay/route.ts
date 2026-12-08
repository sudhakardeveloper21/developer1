import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateTotalPaise } from "@/lib/money";

type AdminClient = ReturnType<typeof createAdminClient>;

type RazorpayPaymentEntity = {
  id?: string;
  order_id?: string;
  amount?: number;
  status?: string;
  email?: string;
  notes?: { package_code?: string };
};

function verifySignature(body: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    event: string;
    id?: string;
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string; amount?: number; status?: string } };
      order?: { entity?: { id?: string; notes?: { package_code?: string } } };
    };
  };

  const admin = createAdminClient();
  const eventId = event.id ?? `${event.event}-${event.payload?.payment?.entity?.id}`;
  const { error: dupeErr } = await admin.from("webhook_events").insert({
    provider: "razorpay",
    event_id: eventId,
    payload: event,
  });
  if (dupeErr) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  if (event.event === "payment.captured") {
    const payment = event.payload?.payment?.entity;
    if (!payment?.id || !payment.order_id) {
      return NextResponse.json({ ok: true });
    }

    const { data: existing } = await admin
      .from("payments")
      .select("id")
      .eq("razorpay_payment_id", payment.id)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, deduped: true });

    const paymentEntity = payment as RazorpayPaymentEntity;
    const packageCode =
      event.payload?.order?.entity?.notes?.package_code ??
      paymentEntity.notes?.package_code;

    if (!packageCode) {
      await admin
        .from("webhook_events")
        .update({ processed_at: new Date().toISOString() })
        .eq("provider", "razorpay")
        .eq("event_id", eventId);
      return NextResponse.json({ ok: true, skipped: "no package" });
    }

    const { data: pkg } = await admin
      .from("packages")
      .select("*, org_id")
      .eq("code", packageCode)
      .single();

    if (!pkg) return NextResponse.json({ error: "Package not found" }, { status: 400 });

    const subtotal = pkg.regular_price_paise;
    const { data: org } = await admin
      .from("organizations")
      .select("gst_rate_bps")
      .eq("id", pkg.org_id)
      .single();
    const { gstPaise, totalPaise } = calculateTotalPaise(subtotal, org?.gst_rate_bps ?? 1800);

    if (payment.amount !== totalPaise) {
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
    }

    const { data: snapshot } = await admin
      .from("order_snapshots")
      .insert({
        package_name: pkg.name,
        package_code: pkg.code,
        regular_price_paise: subtotal,
        founding_price_paise: pkg.founding_price_paise,
        turnaround_working_days: pkg.turnaround_working_days,
        revision_limit: pkg.revision_limit,
        credit_budget: pkg.credit_budget,
        deliverable_config: pkg.deliverable_config,
        gst_rate_bps: org?.gst_rate_bps ?? 1800,
      })
      .select("id")
      .single();

    const orderNumber = `CC-${payment.order_id.slice(-8).toUpperCase()}`;

    const { data: order } = await admin
      .from("orders")
      .insert({
        org_id: pkg.org_id,
        order_number: orderNumber,
        client_id: await ensureCheckoutClient(admin, pkg.org_id, payment),
        package_id: pkg.id,
        snapshot_id: snapshot!.id,
        stage: "paid",
        payment_status: "captured",
        payment_mode: "razorpay",
        subtotal_paise: subtotal,
        gst_paise: gstPaise,
        total_paise: totalPaise,
      })
      .select("id, client_id")
      .single();

    await admin.from("payments").insert({
      org_id: pkg.org_id,
      client_id: order!.client_id,
      order_id: order!.id,
      razorpay_order_id: payment.order_id,
      razorpay_payment_id: payment.id,
      status: "captured",
      payment_mode: "razorpay",
      subtotal_paise: subtotal,
      gst_paise: gstPaise,
      total_paise: totalPaise,
      paid_at: new Date().toISOString(),
    });

    await admin.from("briefs").insert({
      org_id: pkg.org_id,
      order_id: order!.id,
      status: "draft",
    });
  }

  await admin
    .from("webhook_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("provider", "razorpay")
    .eq("event_id", eventId);

  return NextResponse.json({ ok: true });
}

async function ensureCheckoutClient(
  admin: AdminClient,
  orgId: string,
  payment: RazorpayPaymentEntity,
) {
  const email = payment.email ?? `guest+${Date.now()}@checkout.local`;
  const { data: existing } = await admin
    .from("clients")
    .select("id")
    .eq("org_id", orgId)
    .eq("contact_email", email)
    .maybeSingle();
  if (existing) return existing.id;

  const { data: created } = await admin
    .from("clients")
    .insert({
      org_id: orgId,
      business_name: "Checkout customer",
      contact_email: email,
    })
    .select("id")
    .single();
  return created!.id;
}