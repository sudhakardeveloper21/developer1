import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { authAbsoluteUrl, getSupabasePublicEnv, getSessionSigningSecret } from "@/lib/env";
import { redirectWithAppSession } from "@/lib/auth/app-session-redirect";
import { persistServerAppSession } from "@/lib/auth/app-session-store";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import type { AppRole } from "@/lib/constants/roles";
import { NextResponse } from "next/server";
import { AppSessionConfigError } from "@/lib/auth/app-session-core";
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

/** After Supabase returns a session, resolve profile and redirect with cc_session cookie. */
export async function finishLoginWithSession(
  session: Session,
  next: string | null | undefined,
  appBase: string,
): Promise<NextResponse> {
  if (!getSessionSigningSecret()) {
    return authConfigurationResponse(
      "finish-login",
      "session_secret_missing",
      "Set SESSION_SECRET on the server (32+ random bytes).",
    );
  }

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

    const sessionPayload = await persistServerAppSession(session);

    if (profileError) {
      return redirectWithAppSession(accountIssueRedirect(appBase, "profile_access", next), sessionPayload);
    }
    if (!profile?.role) {
      return redirectWithAppSession(accountIssueRedirect(appBase, "profile_missing", next), sessionPayload);
    }
    if (profile.is_active === false) {
      return redirectWithAppSession(accountIssueRedirect(appBase, "profile_inactive", next), sessionPayload);
    }

    const destination = authAbsoluteUrl(
      appBase,
      safeRedirectPathAfterLogin(next ?? undefined, profile.role as AppRole),
    );

    return redirectWithAppSession(destination, sessionPayload);
  } catch (err) {
    if (err instanceof AppSessionConfigError) {
      return authConfigurationResponse("finish-login", err.code, err.message);
    }
    logAuthRouteError("finish-login", err, { userId: session.user.id });
    const res = NextResponse.redirect(loginRedirect(appBase, "session_invalid", next), 303);
    res.headers.set("X-Auth-Error", "finish_login_failed");
    return res;
  }
}