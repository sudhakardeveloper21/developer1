import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  authAbsoluteUrl,
  getSupabasePublicEnv,
  isAppUrlMisconfigured,
  resolveAppUrlForAuth,
  getSessionSigningSecret,
} from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";
import { createAuthApiClient } from "@/lib/supabase/auth-api";
import { finishLoginWithSession } from "@/lib/auth/finish-login";
import { authConfigurationResponse, logAuthRouteError } from "@/lib/auth/auth-route-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

function loginRedirect(appBase: string, error: string, next?: string | null) {
  const url = authAbsoluteUrl(appBase, "/login");
  url.searchParams.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) {
    url.searchParams.set("next", next);
  }
  return url;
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

export async function POST(request: NextRequest) {
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);

  try {
    const env = getSupabasePublicEnv();
    if (!env.ok) {
      return authConfigurationResponse(
        "complete-sign-in",
        "supabase_public_missing",
        "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.",
      );
    }

    if (!getSessionSigningSecret()) {
      return authConfigurationResponse(
        "complete-sign-in",
        "session_secret_missing",
        "Set SESSION_SECRET on the server (Hostinger env / .env).",
      );
    }

    if (isAppUrlMisconfigured()) {
      return authConfigurationResponse(
        "complete-sign-in",
        "app_url_invalid",
        "Set NEXT_PUBLIC_APP_URL to your public site URL (https://your-domain.com).",
      );
    }

    const payload = await parseSignInPayload(request);
    if (!payload) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400 });
    }

    const next = request.nextUrl.searchParams.get("next");
    const supabase = createAuthApiClient();

    let session = null as Awaited<ReturnType<typeof supabase.auth.verifyOtp>>["data"]["session"];

    if (payload.kind === "otp") {
      const { data, error: otpError } = await supabase.auth.verifyOtp({
        email: payload.email,
        token: payload.token,
        type: "email",
      });
      if (otpError) {
        authDiag("complete-sign-in.verifyOtp", { message: otpError.message, code: otpError.code });
        const res = NextResponse.redirect(loginRedirect(appBase, "otp_invalid", next), 303);
        res.headers.set("X-Auth-Error", otpError.code ?? "otp_error");
        return res;
      }
      session = data.session;
    } else {
      const { data, error: setError } = await supabase.auth.setSession({
        access_token: payload.access_token,
        refresh_token: payload.refresh_token,
      });
      if (setError) {
        return NextResponse.redirect(loginRedirect(appBase, "session_invalid", next), 303);
      }
      session = data.session;
    }

    if (!session?.access_token || !session.refresh_token) {
      const res = NextResponse.redirect(loginRedirect(appBase, "session_invalid", next), 303);
      res.headers.set("X-Auth-Error", "no_session_in_response");
      return res;
    }

    authDiag("complete-sign-in.ok", {
      via: payload.kind,
      userId: session.user.id,
      appBaseConfigured: Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim()),
    });

    // HTML 200 + Set-Cookie: Hostinger/reverse proxies often drop cookies on 303 redirects.
    return await finishLoginWithSession(session, next, appBase, "html");
  } catch (err) {
    logAuthRouteError("complete-sign-in", err, { appBaseHost: request.nextUrl.host });
    return NextResponse.json(
      { error: "server_error", code: "complete_sign_in_unhandled" },
      { status: 500 },
    );
  }
}