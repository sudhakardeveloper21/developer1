import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AUTH_USER_ID_COOKIE,
  authUserCookieOptions,
  isTrustedUserId,
} from "@/lib/auth/middleware-user";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";

const schema = z.object({
  email: z.string().email(),
  token: z.string().length(EMAIL_OTP_LENGTH),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true });
  try {
    const supabase = await createRouteHandlerClient(response);
    const { data, error } = await supabase.auth.verifyOtp({
      email: parsed.data.email.trim().toLowerCase(),
      token: parsed.data.token,
      type: "email",
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    const userId = data.user?.id;
    if (isTrustedUserId(userId)) {
      const secure = new URL(request.url).protocol === "https:";
      response.cookies.set(AUTH_USER_ID_COOKIE, userId, authUserCookieOptions(secure));
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Verification service unavailable" }, { status: 503 });
  }
}