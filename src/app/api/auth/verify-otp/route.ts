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
  next: z.string().optional(),
  redirect: z.union([z.boolean(), z.literal("1"), z.literal("0")]).optional(),
});

async function parseBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return request.json();
  }
  const form = await request.formData();
  return {
    email: form.get("email"),
    token: form.get("token"),
    next: form.get("next"),
    redirect: form.get("redirect") === "1",
  };
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await parseBody(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
  }

  const baseUrl = new URL(request.url);
  const sessionParams = new URLSearchParams();
  const next = parsed.data.next;
  if (typeof next === "string" && next.startsWith("/") && !next.startsWith("//")) {
    sessionParams.set("next", next);
  }
  const sessionPath = sessionParams.toString()
    ? `/api/auth/session-redirect?${sessionParams}`
    : "/api/auth/session-redirect";
  const useRedirect = parsed.data.redirect === true || parsed.data.redirect === "1";

  const response = useRedirect
    ? NextResponse.redirect(new URL(sessionPath, baseUrl), 303)
    : NextResponse.json({ ok: true });

  try {
    const supabase = await createRouteHandlerClient(response);
    const { data, error } = await supabase.auth.verifyOtp({
      email: parsed.data.email.trim().toLowerCase(),
      token: parsed.data.token,
      type: "email",
    });
    if (error) {
      if (useRedirect) {
        const login = new URL("/login", baseUrl);
        login.searchParams.set("error", "auth");
        if (next?.startsWith("/")) login.searchParams.set("next", next);
        return NextResponse.redirect(login, 303);
      }
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    const userId = data.user?.id;
    if (isTrustedUserId(userId)) {
      const secure = baseUrl.protocol === "https:";
      response.cookies.set(AUTH_USER_ID_COOKIE, userId, authUserCookieOptions(secure));
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Verification service unavailable" }, { status: 503 });
  }
}