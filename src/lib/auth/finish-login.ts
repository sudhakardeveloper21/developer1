import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { authAbsoluteUrl, getSupabasePublicEnv, getSessionSigningSecret } from "@/lib/env";
import {
  htmlRedirectTo,
  htmlRedirectWithAppSession,
  redirectWithAppSession,
} from "@/lib/auth/app-session-redirect";
import { buildLoginHandoffQuery } from "@/lib/auth/login-handoff";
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
export type LoginCookieDelivery = "redirect" | "html";

function loginSuccessResponse(
  destination: URL,
  payload: Awaited<ReturnType<typeof persistServerAppSession>>,
  delivery: LoginCookieDelivery,
) {
  return delivery === "html"
    ? htmlRedirectWithAppSession(destination, payload)
    : redirectWithAppSession(destination, payload);
}

export async function finishLoginWithSession(
  session: Session,
  next: string | null | undefined,
  appBase: string,
  delivery: LoginCookieDelivery = "html",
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
      return loginSuccessResponse(
        accountIssueRedirect(appBase, "profile_access", next),
        sessionPayload,
        delivery,
      );
    }
    if (!profile?.role) {
      return loginSuccessResponse(
        accountIssueRedirect(appBase, "profile_missing", next),
        sessionPayload,
        delivery,
      );
    }
    if (profile.is_active === false) {
      return loginSuccessResponse(
        accountIssueRedirect(appBase, "profile_inactive", next),
        sessionPayload,
        delivery,
      );
    }

    const destinationPath = safeRedirectPathAfterLogin(next ?? undefined, profile.role as AppRole);

    if (sessionPayload.v === 3) {
      const handoff = buildLoginHandoffQuery(sessionPayload.sid, sessionPayload.exp);
      const finalize = authAbsoluteUrl(appBase, "/auth/complete");
      finalize.searchParams.set("sid", handoff.sid);
      finalize.searchParams.set("exp", handoff.exp);
      finalize.searchParams.set("sig", handoff.sig);
      finalize.searchParams.set("next", destinationPath);
      return htmlRedirectTo(finalize);
    }

    const destination = authAbsoluteUrl(appBase, destinationPath);
    return loginSuccessResponse(destination, sessionPayload, delivery);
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