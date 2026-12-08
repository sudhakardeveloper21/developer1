import { NextResponse } from "next/server";
import { z } from "zod";
import Razorpay from "razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { calculateTotalPaise } from "@/lib/money";
import { isDemoPaymentMode } from "@/lib/payment-mode";
import { placeDemoCheckoutOrder } from "@/lib/services/checkout";
import { EXTRA_VIDEO_ADDON_CODE } from "@/lib/checkout/constants";

const bodySchema = z.object({
  packageCode: z.string(),
  clientEmail: z.string().email(),
  clientName: z.string().min(1),
  extraVideo: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: pkg } = await admin
    .from("packages")
    .select("*")
    .eq("code", parsed.data.packageCode)
    .eq("is_purchasable", true)
    .single();

  if (!pkg) {
    return NextResponse.json({ error: "Package not available" }, { status: 404 });
  }

  let addonPaise = 0;
  if (parsed.data.extraVideo) {
    const { data: addon } = await admin
      .from("package_addons")
      .select("price_paise")
      .eq("org_id", pkg.org_id)
      .eq("code", EXTRA_VIDEO_ADDON_CODE)
      .eq("is_active", true)
      .single();
    if (!addon) {
      return NextResponse.json({ error: "Add-on not available" }, { status: 404 });
    }
    addonPaise = addon.price_paise;
  }

  const { data: org } = await admin
    .from("organizations")
    .select("gst_rate_bps")
    .eq("id", pkg.org_id)
    .single();

  const subtotal = pkg.regular_price_paise + addonPaise;
  const gstRate = org?.gst_rate_bps ?? Number(process.env.GST_RATE_BPS ?? 1800);
  const { gstPaise, totalPaise } = calculateTotalPaise(subtotal, gstRate);

  if (isDemoPaymentMode()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sign in with a client account to place a demo order.", code: "AUTH_REQUIRED" },
        { status: 401 },
      );
    }

    try {
      const result = await placeDemoCheckoutOrder({
        packageCode: parsed.data.packageCode,
        extraVideo: parsed.data.extraVideo,
        authUserId: user.id,
        clientEmail: parsed.data.clientEmail,
        businessName: parsed.data.clientName,
      });

      return NextResponse.json({
        mode: "demo",
        orderId: result.orderId,
        orderNumber: result.orderNumber,
        subtotalPaise: result.subtotalPaise,
        gstPaise: result.gstPaise,
        totalPaise: result.totalPaise,
        redirectUrl: `/checkout/success?order=${result.orderId}`,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Checkout failed";
      if (msg === "AUTH_FORBIDDEN") {
        return NextResponse.json(
          { error: "Demo checkout requires a client account.", code: "CLIENT_ROLE_REQUIRED" },
          { status: 403 },
        );
      }
      if (msg === "CLIENT_NOT_LINKED") {
        return NextResponse.json(
          {
            error:
              "Your account is not linked to a client profile. Ask an administrator to complete client onboarding.",
            code: "CLIENT_NOT_LINKED",
          },
          { status: 403 },
        );
      }
      if (msg === "EMAIL_MISMATCH") {
        return NextResponse.json(
          { error: "Email must match your signed-in account.", code: "EMAIL_MISMATCH" },
          { status: 400 },
        );
      }
      return NextResponse.json({ error: "Unable to create demo order", code: msg }, { status: 400 });
    }
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json(
      {
        error: "Online payments are not configured. Set PAYMENT_MODE=demo or configure Razorpay.",
        subtotalPaise: subtotal,
        gstPaise,
        totalPaise,
      },
      { status: 503 },
    );
  }

  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const receipt = `cc_${Date.now()}`;
  const rzpOrder = await razorpay.orders.create({
    amount: totalPaise,
    currency: "INR",
    receipt,
    notes: { package_code: pkg.code, extra_video: parsed.data.extraVideo ? "1" : "0" },
  });

  return NextResponse.json({
    mode: "razorpay",
    keyId,
    razorpayOrderId: rzpOrder.id,
    amount: totalPaise,
    currency: "INR",
    package: { code: pkg.code, name: pkg.name },
    customer: {
      email: parsed.data.clientEmail,
      name: parsed.data.clientName,
    },
  });
}