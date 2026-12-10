import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { authAbsoluteUrl, getSupabasePublicEnv } from "@/lib/env";
import { createSessionRedirectResponse } from "@/lib/supabase/persist-session-cookies";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import type { AppRole } from "@/lib/constants/roles";
import { NextResponse } from "next/server";
import { authConfigurationResponse, logAuthRouteError } from "@/lib/auth/auth-route-error";

function accountIssueRedirect(appBase: string, code: string, next?: string | null) {
  const url = authAbsoluteUrl(appBase, "/auth/account-issue");
  url.searchParams.set("code", code);
  if (next?.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return url;
}

function loginRedirect(appBase: string, error: string, next?: string | null) {
  const url = authAbsoluteUrl(appBase, "/login");
  url.searchParams.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return url;
}

function redirectWithSupabaseSession(
  appBase: string,
  destinationPath: string,
  session: Session,
  supabaseUrl: string,
) {
  const destination = authAbsoluteUrl(appBase, destinationPath);
  return createSessionRedirectResponse(destination, supabaseUrl, session);
}

/** After OTP/password: set Supabase auth cookies only, then redirect. */
export async function finishLoginWithSession(
  session: Session,
  next: string | null | undefined,
  appBase: string,
): Promise<NextResponse> {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    return authConfigurationResponse(
      "finish-login",
      "supabase_public_missing",
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.",
    );
  }

  try {
    const authed = createClient(env.url, env.anonKey, {
      global: { headers: { Authorization: `Bearer ${session.access_token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: profile, error: profileError } = await authed
      .from("users")
      .select("role, is_active")
      .eq("id", session.user.id)
      .maybeSingle();

    if (profileError) {
      logAuthRouteError("finish-login.profile", profileError, {
        code: profileError.code,
        userId: session.user.id,
      });
      const dest = accountIssueRedirect(appBase, "profile_access", next);
      return redirectWithSupabaseSession(
        appBase,
        `${dest.pathname}${dest.search}`,
        session,
        env.url,
      );
    }
    if (!profile?.role) {
      const dest = accountIssueRedirect(appBase, "profile_missing", next);
      return redirectWithSupabaseSession(
        appBase,
        `${dest.pathname}${dest.search}`,
        session,
        env.url,
      );
    }
    if (profile.is_active === false) {
      const dest = accountIssueRedirect(appBase, "profile_inactive", next);
      return redirectWithSupabaseSession(
        appBase,
        `${dest.pathname}${dest.search}`,
        session,
        env.url,
      );
    }

    const destinationPath = safeRedirectPathAfterLogin(next ?? undefined, profile.role as AppRole);
    return redirectWithSupabaseSession(appBase, destinationPath, session, env.url);
  } catch (err) {
    logAuthRouteError("finish-login", err, { userId: session.user.id });
    return NextResponse.redirect(loginRedirect(appBase, "session_invalid", next), 303);
  }
}