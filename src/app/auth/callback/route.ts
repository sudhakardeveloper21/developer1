import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import type { AppRole } from "@/lib/constants/roles";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { authDiag } from "@/lib/auth/diagnostics";

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

function loginWithError(origin: string, code: string) {
  return NextResponse.redirect(new URL(`/login?error=${code}`, origin));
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

  const finish = async (
    sessionResponse: NextResponse,
    supabase: Awaited<ReturnType<typeof createRouteHandlerClient>>,
  ) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    authDiag("callback.authed", { hasUser: Boolean(user), isPasswordReset, safeNext });

    if (!user) {
      return loginWithError(origin, "auth");
    }

    if (isPasswordReset) {
      return sessionResponse;
    }

    const { data: profile, error } = await supabase
      .from("users")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      authDiag("callback.profile_error", { code: error.code, message: error.message });
      return loginWithError(origin, "profile_access");
    }
    if (!profile) {
      return loginWithError(origin, "profile_missing");
    }
    if (!profile.is_active) {
      return loginWithError(origin, "profile_inactive");
    }

    const path = safeRedirectPathAfterLogin(safeNext, profile.role as AppRole);
    if (path === safeNext) {
      return sessionResponse;
    }
    const final = NextResponse.redirect(new URL(path, origin));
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
        authDiag("callback.verifyOtp.error", { message: error.message });
        return loginWithError(origin, "auth");
      }
      return finish(sessionResponse, supabase);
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
        authDiag("callback.exchange.error", { message: error.message });
        return loginWithError(origin, "auth");
      }
      return finish(sessionResponse, supabase);
    } catch {
      return loginWithError(origin, "auth");
    }
  }

  return loginWithError(origin, "auth");
}