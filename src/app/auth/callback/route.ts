import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import type { AppRole } from "@/lib/constants/roles";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import {
  AUTH_USER_ID_COOKIE,
  authUserCookieOptions,
  isTrustedUserId,
} from "@/lib/auth/middleware-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

function loginWithError(origin: string, code: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", code);
  return NextResponse.redirect(url);
}

async function profileRedirectPath(userId: string, next: string): Promise<string> {
  try {
    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("users")
      .select("role, is_active")
      .eq("id", userId)
      .maybeSingle();

    if (!profile) {
      return `/login?${new URLSearchParams({ error: "profile_missing" }).toString()}`;
    }
    if (!profile.is_active) {
      return `/login?${new URLSearchParams({ error: "profile_inactive" }).toString()}`;
    }
    return safeRedirectPathAfterLogin(next, profile.role as AppRole);
  } catch {
    return `/login?${new URLSearchParams({ error: "profile_access" }).toString()}`;
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const otpType = url.searchParams.get("type");
  const nextParam = url.searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
  const isPasswordReset = safeNext.startsWith("/auth/update-password");

  const complete = async (
    sessionResponse: NextResponse,
    supabase: Awaited<ReturnType<typeof createRouteHandlerClient>>,
  ) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && isTrustedUserId(user.id)) {
      const secure = url.protocol === "https:";
      sessionResponse.cookies.set(AUTH_USER_ID_COOKIE, user.id, authUserCookieOptions(secure));
    }

    let target = safeNext;
    if (!isPasswordReset) {
      if (!user) {
        return loginWithError(origin, "auth");
      }
      target = await profileRedirectPath(user.id, safeNext);
    }

    if (target === safeNext) {
      return sessionResponse;
    }

    const final = NextResponse.redirect(new URL(target, origin));
    copyCookies(sessionResponse, final);
    return final;
  };

  if (tokenHash && otpType) {
    const sessionResponse = NextResponse.redirect(new URL(safeNext, origin));
    try {
      const supabase = await createRouteHandlerClient(sessionResponse);
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpType as EmailOtpType,
      });
      if (error) {
        return loginWithError(origin, "auth");
      }
      return complete(sessionResponse, supabase);
    } catch {
      return loginWithError(origin, "auth");
    }
  }

  if (code) {
    const sessionResponse = NextResponse.redirect(new URL(safeNext, origin));
    try {
      const supabase = await createRouteHandlerClient(sessionResponse);
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return loginWithError(origin, "auth");
      }
      return complete(sessionResponse, supabase);
    } catch {
      return loginWithError(origin, "auth");
    }
  }

  return loginWithError(origin, "auth");
}