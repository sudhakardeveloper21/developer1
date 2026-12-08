import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateTotalPaise } from "@/lib/money";
import { EXTRA_VIDEO_ADDON_CODE } from "@/lib/checkout/constants";

export type DemoCheckoutInput = {
  packageCode: string;
  extraVideo: boolean;
  authUserId: string;
  clientEmail: string;
  businessName: string;
};

export type DemoCheckoutResult = {
  orderId: string;
  orderNumber: string;
  clientId: string;
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
};

function idempotencyKey(input: DemoCheckoutInput, orgId: string, clientId: string): string {
  const raw = `${orgId}:${clientId}:${input.packageCode}:${input.extraVideo ? "1" : "0"}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

export async function placeDemoCheckoutOrder(input: DemoCheckoutInput): Promise<DemoCheckoutResult> {
  const admin = createAdminClient();

  const { data: profile } = await admin
    .from("users")
    .select("id, org_id, email, role, is_active")
    .eq("id", input.authUserId)
    .single();

  if (!profile?.is_active || profile.role !== "client") {
    throw new Error("AUTH_FORBIDDEN");
  }

  if (profile.email.toLowerCase() !== input.clientEmail.toLowerCase()) {
    throw new Error("EMAIL_MISMATCH");
  }

  const { data: client } = await admin
    .from("clients")
    .select("id, org_id, user_id, contact_email")
    .eq("user_id", input.authUserId)
    .maybeSingle();

  if (!client || client.user_id !== input.authUserId) {
    throw new Error("CLIENT_NOT_LINKED");
  }

  if (client.org_id !== profile.org_id) {
    throw new Error("CLIENT_ORG_MISMATCH");
  }

  const { data: pkg } = await admin
    .from("packages")
    .select("*")
    .eq("org_id", client.org_id)
    .eq("code", input.packageCode)
    .eq("is_purchasable", true)
    .single();

  if (!pkg) {
    throw new Error("PACKAGE_NOT_FOUND");
  }

  let addonPaise = 0;
  let addonMeta: Record<string, unknown> = {};
  if (input.extraVideo) {
    const { data: addon } = await admin
      .from("package_addons")
      .select("code, price_paise, config")
      .eq("org_id", client.org_id)
      .eq("code", EXTRA_VIDEO_ADDON_CODE)
      .eq("is_active", true)
      .single();
    if (!addon) throw new Error("ADDON_NOT_FOUND");
    addonPaise = addon.price_paise;
    addonMeta = { addon_code: addon.code, addon_config: addon.config };
  }

  const { data: org } = await admin
    .from("organizations")
    .select("gst_rate_bps")
    .eq("id", client.org_id)
    .single();

  const gstRate = org?.gst_rate_bps ?? Number(process.env.GST_RATE_BPS ?? 1800);
  const subtotalPaise = pkg.regular_price_paise + addonPaise;
  const { gstPaise, totalPaise } = calculateTotalPaise(subtotalPaise, gstRate);

  const dedupeKey = idempotencyKey(input, client.org_id, client.id);

  const { data: existing } = await admin
    .from("orders")
    .select("id, order_number, subtotal_paise, gst_paise, total_paise")
    .eq("client_id", client.id)
    .eq("payment_mode", "demo")
    .eq("metadata->>idempotency_key", dedupeKey)
    .maybeSingle();

  if (existing) {
    return {
      orderId: existing.id,
      orderNumber: existing.order_number,
      clientId: client.id,
      subtotalPaise: existing.subtotal_paise,
      gstPaise: existing.gst_paise,
      totalPaise: existing.total_paise,
    };
  }

  const deliverableConfig = {
    ...(typeof pkg.deliverable_config === "object" && pkg.deliverable_config !== null
      ? pkg.deliverable_config
      : {}),
    ...addonMeta,
  };

  const { data: snapshot, error: snapErr } = await admin
    .from("order_snapshots")
    .insert({
      package_name: pkg.name,
      package_code: pkg.code,
      regular_price_paise: subtotalPaise,
      founding_price_paise: pkg.founding_price_paise,
      turnaround_working_days: pkg.turnaround_working_days,
      revision_limit: pkg.revision_limit,
      credit_budget: pkg.credit_budget,
      deliverable_config: deliverableConfig,
      gst_rate_bps: gstRate,
    })
    .select("id")
    .single();
  if (snapErr || !snapshot) throw snapErr ?? new Error("SNAPSHOT_FAILED");

  const orderNumber = `CC-DEMO-${Date.now().toString(36).toUpperCase()}`;

  const { data: order, error: orderErr } = await admin
    .from("orders")
    .insert({
      org_id: client.org_id,
      order_number: orderNumber,
      client_id: client.id,
      package_id: pkg.id,
      snapshot_id: snapshot.id,
      stage: "paid",
      payment_status: "simulated",
      payment_mode: "demo",
      subtotal_paise: subtotalPaise,
      gst_paise: gstPaise,
      total_paise: totalPaise,
      metadata: {
        source: "demo_checkout",
        idempotency_key: dedupeKey,
        extra_video: input.extraVideo,
      },
    })
    .select("id")
    .single();
  if (orderErr || !order) throw orderErr ?? new Error("ORDER_FAILED");

  await admin.from("payments").insert({
    org_id: client.org_id,
    client_id: client.id,
    order_id: order.id,
    status: "simulated",
    payment_mode: "demo",
    subtotal_paise: subtotalPaise,
    gst_paise: gstPaise,
    total_paise: totalPaise,
    paid_at: null,
    metadata: { billable: false, note: "Demo checkout — no funds collected" },
  });

  await admin.from("briefs").insert({
    org_id: client.org_id,
    order_id: order.id,
    status: "draft",
  });

  return {
    orderId: order.id,
    orderNumber,
    clientId: client.id,
    subtotalPaise,
    gstPaise,
    totalPaise,
  };
}