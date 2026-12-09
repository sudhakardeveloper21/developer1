import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv, getAppUrl } from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";

const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
});

const otpSchema = z.object({
  email: z.string().email(),
  token: z.string().min(EMAIL_OTP_LENGTH).max(12),
});

type SignInPayload =
  | { kind: "otp"; email: string; token: string }
  | { kind: "tokens"; access_token: string; refresh_token: string };

function loginRedirect(error: string, next?: string | null) {
  const url = new URL("/login", getAppUrl());
  url.searchParams.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) {
    url.searchParams.set("next", next);
  }
  return url;
}

function sessionRedirectUrl(next?: string | null) {
  const url = new URL("/api/auth/session-redirect", getAppUrl());
  if (next?.startsWith("/") && !next.startsWith("//")) {
    url.searchParams.set("next", next);
  }
  return url;
}

function authCookieCount(response: NextResponse): number {
  return response.cookies.getAll().filter((c) => c.name.includes("-auth-token")).length;
}

/** @supabase/ssr applies Set-Cookie in an async SIGNED_IN handler — wait briefly. */
async function waitForAuthCookiesOnResponse(response: NextResponse, maxMs = 5000): Promise<number> {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const count = authCookieCount(response);
    if (count > 0) return count;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return authCookieCount(response);
}

async function parseSignInPayload(request: NextRequest): Promise<SignInPayload | null> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const raw = await request.json();
    const otp = otpSchema.safeParse(raw);
    if (otp.success) {
      return {
        kind: "otp",
        email: otp.data.email.trim().toLowerCase(),
        token: otp.data.token.replace(/\D/g, "").slice(0, EMAIL_OTP_LENGTH),
      };
    }
    const tokens = tokenSchema.safeParse(raw);
    if (tokens.success) return { kind: "tokens", ...tokens.data };
    return null;
  }

  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const form = await request.formData();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const tokenRaw = String(form.get("token") ?? "");
    if (email && tokenRaw) {
      const token = tokenRaw.replace(/\D/g, "").slice(0, EMAIL_OTP_LENGTH);
      if (token.length === EMAIL_OTP_LENGTH && z.string().email().safeParse(email).success) {
        return { kind: "otp", email, token };
      }
    }
    const tokens = tokenSchema.safeParse({
      access_token: form.get("access_token"),
      refresh_token: form.get("refresh_token"),
    });
    if (tokens.success) return { kind: "tokens", ...tokens.data };
    return null;
  }

  return null;
}

/** Verify OTP or accept tokens, set auth cookies on the redirect response, then session-redirect. */
export async function POST(request: NextRequest) {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    return NextResponse.json({ error: "configuration" }, { status: 503 });
  }

  const payload = await parseSignInPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const next = request.nextUrl.searchParams.get("next");
  const response = NextResponse.redirect(sessionRedirectUrl(next), 303);
  const supabase = createRouteHandlerClient(request, response);

  if (payload.kind === "otp") {
    const { error: otpError } = await supabase.auth.verifyOtp({
      email: payload.email,
      token: payload.token,
      type: "email",
    });
    if (otpError) {
      authDiag("complete-sign-in.verifyOtp", { message: otpError.message, code: otpError.code });
      return NextResponse.redirect(loginRedirect("otp_invalid", next), 303);
    }
  } else {
    const { error: setError } = await supabase.auth.setSession({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
    });
    if (setError) {
      authDiag("complete-sign-in.setSession", { message: setError.message, code: setError.code });
      return NextResponse.redirect(loginRedirect("session_invalid", next), 303);
    }
  }

  await supabase.auth.getUser();
  const cookieCount = await waitForAuthCookiesOnResponse(response);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  authDiag("complete-sign-in.ok", {
    via: payload.kind,
    hasUser: Boolean(user?.id),
    cookieCount,
  });

  if (!user?.id || cookieCount === 0) {
    authDiag("complete-sign-in.noCookies", { cookieCount, hasUser: Boolean(user?.id) });
    return NextResponse.redirect(loginRedirect("session_invalid", next), 303);
  }

  return response;
}