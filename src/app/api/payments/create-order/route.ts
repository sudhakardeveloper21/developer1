import { NextResponse } from "next/server";
import { z } from "zod";
import Razorpay from "razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateTotalPaise } from "@/lib/money";

const bodySchema = z.object({
  packageCode: z.string(),
  clientEmail: z.string().email(),
  clientName: z.string().min(1),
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

  const { data: org } = await admin
    .from("organizations")
    .select("gst_rate_bps")
    .eq("id", pkg.org_id)
    .single();

  const subtotal = pkg.regular_price_paise;
  const gstRate = org?.gst_rate_bps ?? Number(process.env.GST_RATE_BPS ?? 1800);
  const { gstPaise, totalPaise } = calculateTotalPaise(subtotal, gstRate);

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json(
      { error: "Razorpay not configured", subtotalPaise: subtotal, totalPaise },
      { status: 503 },
    );
  }

  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const receipt = `cc_${Date.now()}`;
  const rzpOrder = await razorpay.orders.create({
    amount: totalPaise,
    currency: "INR",
    receipt,
    notes: { package_code: pkg.code },
  });

  return NextResponse.json({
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