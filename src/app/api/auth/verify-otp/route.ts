import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";
import { messageForOtpVerifyError } from "@/lib/auth/otp-errors";

const tokenSchema = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().length(EMAIL_OTP_LENGTH));

const schema = z.object({
  email: z.string().email(),
  token: tokenSchema,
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

function loginRedirect(baseUrl: URL, error: string, next?: string | null) {
  const login = new URL("/login", baseUrl);
  login.searchParams.set("error", error);
  if (next && typeof next === "string" && next.startsWith("/") && !next.startsWith("//")) {
    login.searchParams.set("next", next);
  }
  return NextResponse.redirect(login, 303);
}

/** Browser must not open this URL directly — OTP verify is POST only from the login form. */
export async function GET(request: Request) {
  const baseUrl = new URL(request.url);
  return loginRedirect(baseUrl, "otp_invalid", baseUrl.searchParams.get("next"));
}

export async function POST(request: Request) {
  const baseUrl = new URL(request.url);
  const raw = await parseBody(request);
  const wantsRedirect = raw.redirect === true || raw.redirect === "1";

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    if (wantsRedirect) {
      return loginRedirect(baseUrl, "otp_invalid", raw.next as string | undefined);
    }
    return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
  }

  const sessionParams = new URLSearchParams();
  const next = parsed.data.next;
  if (typeof next === "string" && next.startsWith("/") && !next.startsWith("//")) {
    sessionParams.set("next", next);
  }
  const sessionPath = sessionParams.toString()
    ? `/api/auth/session-redirect?${sessionParams}`
    : "/api/auth/session-redirect";

  const response = wantsRedirect
    ? NextResponse.redirect(new URL(sessionPath, baseUrl), 303)
    : NextResponse.json({ ok: true });

  try {
    const supabase = await createRouteHandlerClient(response);
    const { error } = await supabase.auth.verifyOtp({
      email: parsed.data.email.trim().toLowerCase(),
      token: parsed.data.token,
      type: "email",
    });
    if (error) {
      const msg = messageForOtpVerifyError(error.message);
      if (wantsRedirect) {
        return loginRedirect(baseUrl, "auth", next);
      }
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    return response;
  } catch {
    if (wantsRedirect) {
      return loginRedirect(baseUrl, "auth", next);
    }
    return NextResponse.json({ error: "Verification service unavailable" }, { status: 503 });
  }
}