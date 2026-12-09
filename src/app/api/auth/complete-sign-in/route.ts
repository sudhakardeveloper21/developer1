import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv } from "@/lib/env";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import { ensureDemoPortalProfile } from "@/lib/auth/ensure-demo-portal-profile";
import { authDiag } from "@/lib/auth/diagnostics";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";
import type { AppRole } from "@/lib/constants/roles";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

type CookieToSet = { name: string; value: string; options: CookieOptions };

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

function loginUrl(request: NextRequest, error: string, next?: string | null) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  const params = new URLSearchParams();
  params.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) params.set("next", next);
  url.search = params.toString();
  return url;
}

function redirectWithCookies(pathOrUrl: URL, cookiesToSet: CookieToSet[]): NextResponse {
  const response = NextResponse.redirect(pathOrUrl, 303);
  cookiesToSet.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  return response;
}

async function resolveRole(
  supabase: SupabaseClient,
  userId: string,
  email: string,
): Promise<{ ok: true; role: AppRole } | { ok: false; reason: string }> {
  const { data: profile, error } = await supabase
    .from("users")
    .select("id, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    return { ok: false, reason: "profile_access" };
  }

  if (profile?.id) {
    if (profile.is_active === false) return { ok: false, reason: "profile_inactive" };
    return { ok: true, role: profile.role as AppRole };
  }

  const linked = await ensureDemoPortalProfile(userId, email);
  if (linked) {
    const retry = await supabase
      .from("users")
      .select("id, role, is_active")
      .eq("id", userId)
      .maybeSingle();
    if (retry.data?.id && retry.data.is_active !== false) {
      return { ok: true, role: retry.data.role as AppRole };
    }
  }

  return { ok: false, reason: "profile_missing" };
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

/** Verify OTP or accept tokens, set auth cookies, redirect to CRM/portal. */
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
  const pendingCookies: CookieToSet[] = [];

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        pendingCookies.push(...cookiesToSet);
      },
    },
  });

  if (payload.kind === "otp") {
    const { error: otpError } = await supabase.auth.verifyOtp({
      email: payload.email,
      token: payload.token,
      type: "email",
    });
    if (otpError) {
      authDiag("complete-sign-in.verifyOtp", { message: otpError.message, code: otpError.code });
      return redirectWithCookies(loginUrl(request, "otp_invalid", next), pendingCookies);
    }
  } else {
    const { error: setError } = await supabase.auth.setSession({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
    });
    if (setError) {
      authDiag("complete-sign-in.setSession", { message: setError.message, code: setError.code });
      return redirectWithCookies(loginUrl(request, "session_invalid", next), pendingCookies);
    }
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    authDiag("complete-sign-in.noUser", { message: userError?.message, code: userError?.code });
    return redirectWithCookies(loginUrl(request, "session_invalid", next), pendingCookies);
  }

  const roleResult = await resolveRole(supabase, user.id, user.email ?? "");
  if (!roleResult.ok) {
    return redirectWithCookies(loginUrl(request, roleResult.reason, next), pendingCookies);
  }

  const path = safeRedirectPathAfterLogin(next ?? undefined, roleResult.role);
  authDiag("complete-sign-in.ok", {
    path,
    role: roleResult.role,
    cookieCount: pendingCookies.length,
    via: payload.kind,
  });

  return redirectWithCookies(new URL(path, request.url), pendingCookies);
}