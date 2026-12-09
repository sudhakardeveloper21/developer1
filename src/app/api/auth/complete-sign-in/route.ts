import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv, getAppUrl } from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";
import {
  countAuthTokenSpecs,
  buildSupabaseAuthCookieSpecs,
  createSessionRedirectResponse,
} from "@/lib/supabase/persist-session-cookies";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import type { AppRole } from "@/lib/constants/roles";
import type { Session } from "@supabase/supabase-js";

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

type CookieToSet = { name: string; value: string; options: CookieOptions };

function loginRedirect(error: string, next?: string | null) {
  const url = new URL("/login", getAppUrl());
  url.searchParams.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) {
    url.searchParams.set("next", next);
  }
  return url;
}

function accountIssueRedirect(code: string, next?: string | null) {
  const url = new URL("/auth/account-issue", getAppUrl());
  url.searchParams.set("code", code);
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

/** Verify OTP, emit raw Set-Cookie on 303, redirect straight to CRM/portal (one hop). */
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

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll() {
        // Session is written explicitly on the redirect response below.
      },
    },
  });

  let session: Session | null = null;

  if (payload.kind === "otp") {
    const { data, error: otpError } = await supabase.auth.verifyOtp({
      email: payload.email,
      token: payload.token,
      type: "email",
    });
    if (otpError) {
      authDiag("complete-sign-in.verifyOtp", { message: otpError.message, code: otpError.code });
      return NextResponse.redirect(loginRedirect("otp_invalid", next), 303);
    }
    session = data.session ?? (await supabase.auth.getSession()).data.session;
  } else {
    const { data, error: setError } = await supabase.auth.setSession({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
    });
    if (setError) {
      authDiag("complete-sign-in.setSession", { message: setError.message, code: setError.code });
      return NextResponse.redirect(loginRedirect("session_invalid", next), 303);
    }
    session = data.session;
  }

  if (!session?.access_token || !session.refresh_token) {
    authDiag("complete-sign-in.noSession", { via: payload.kind });
    return NextResponse.redirect(loginRedirect("session_invalid", next), 303);
  }

  const specs = buildSupabaseAuthCookieSpecs(env.url, session);
  if (countAuthTokenSpecs(specs) === 0) {
    return NextResponse.redirect(loginRedirect("session_invalid", next), 303);
  }

  const authed = createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    global: {
      headers: { Authorization: `Bearer ${session.access_token}` },
    },
    cookies: {
      getAll: () => [],
      setAll: () => {},
    },
  });

  const { data: profile, error: profileError } = await authed
    .from("users")
    .select("role, is_active")
    .eq("id", session.user.id)
    .maybeSingle();

  if (profileError) {
    authDiag("complete-sign-in.profileError", { code: profileError.code });
    return createSessionRedirectResponse(accountIssueRedirect("profile_access", next), env.url, session);
  }

  if (!profile?.role) {
    return createSessionRedirectResponse(accountIssueRedirect("profile_missing", next), env.url, session);
  }

  if (profile.is_active === false) {
    return createSessionRedirectResponse(accountIssueRedirect("profile_inactive", next), env.url, session);
  }

  const destination = new URL(
    safeRedirectPathAfterLogin(next ?? undefined, profile.role as AppRole),
    getAppUrl(),
  );

  authDiag("complete-sign-in.ok", {
    via: payload.kind,
    userId: session.user.id,
    role: profile.role,
    cookieSpecs: countAuthTokenSpecs(specs),
  });

  return createSessionRedirectResponse(destination, env.url, session);
}