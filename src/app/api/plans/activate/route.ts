import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { placeDemoCheckoutOrder } from "@/lib/services/checkout";

const bodySchema = z.object({
  packageCode: z.string().min(1),
  clientEmail: z.string().email(),
  clientName: z.string().min(1),
  extraVideo: z.boolean().optional().default(false),
});

/** No payment gateway — activate package / subscription for the signed-in client. */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Sign in to continue with your plan.", code: "AUTH_REQUIRED" },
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
      mode: "plan_activate",
      orderId: result.orderId,
      orderNumber: result.orderNumber,
      redirectUrl: `/portal/subscription?activated=1&order=${result.orderId}`,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Activation failed";
    if (msg === "AUTH_FORBIDDEN") {
      return NextResponse.json(
        {
          error: "Plan activation is for client accounts. Staff can assign packages in CRM.",
          code: "CLIENT_ROLE_REQUIRED",
        },
        { status: 403 },
      );
    }
    if (msg === "CLIENT_NOT_LINKED") {
      return NextResponse.json(
        {
          error: "Your account is not linked to a client profile. Contact Urban Nexus support.",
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
    return NextResponse.json({ error: "Unable to activate plan", code: msg }, { status: 400 });
  }
}