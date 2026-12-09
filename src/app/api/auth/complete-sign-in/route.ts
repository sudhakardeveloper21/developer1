import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv, getAppUrl } from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";
import { EMAIL_OTP_LENGTH } from "@/lib/auth/otp";
import {
  persistSupabaseSessionOnCookieStore,
  persistSupabaseSessionOnResponse,
} from "@/lib/supabase/persist-session-cookies";
import type { Session } from "@supabase/supabase-js";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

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

function sessionRedirectUrl(next?: string | null) {
  const url = new URL("/api/auth/session-redirect", getAppUrl());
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

/** Verify OTP or tokens, set auth cookies on the redirect, then session-redirect. */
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
  const cookieStore = await cookies();
  const redirectResponse = NextResponse.redirect(sessionRedirectUrl(next), 303);

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
          redirectResponse.cookies.set(name, value, options);
        });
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

  persistSupabaseSessionOnCookieStore(cookieStore, env.url, session);
  persistSupabaseSessionOnResponse(redirectResponse, env.url, session);

  const responseCookieCount = redirectResponse.cookies
    .getAll()
    .filter((c) => c.name.includes("-auth-token") && c.value).length;

  authDiag("complete-sign-in.ok", {
    via: payload.kind,
    userId: session.user.id,
    responseCookieCount,
  });

  if (responseCookieCount === 0) {
    return NextResponse.redirect(loginRedirect("session_invalid", next), 303);
  }

  return redirectResponse;
}