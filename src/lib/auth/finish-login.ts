import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { getAppUrl, getSupabasePublicEnv } from "@/lib/env";
import { redirectWithAppSession } from "@/lib/auth/app-session-redirect";
import { persistServerAppSession } from "@/lib/auth/app-session-store";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import type { AppRole } from "@/lib/constants/roles";
import { NextResponse } from "next/server";

function accountIssueRedirect(code: string, next?: string | null) {
  const url = new URL("/auth/account-issue", getAppUrl());
  url.searchParams.set("code", code);
  if (next?.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return url;
}

/** After Supabase returns a session, resolve profile and redirect with cc_session cookie. */
export async function finishLoginWithSession(
  session: Session,
  next?: string | null,
): Promise<NextResponse> {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    return NextResponse.json({ error: "configuration" }, { status: 503 });
  }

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
    return redirectWithAppSession(accountIssueRedirect("profile_access", next), sessionPayload);
  }
  if (!profile?.role) {
    return redirectWithAppSession(accountIssueRedirect("profile_missing", next), sessionPayload);
  }
  if (profile.is_active === false) {
    return redirectWithAppSession(accountIssueRedirect("profile_inactive", next), sessionPayload);
  }

  const destination = new URL(
    safeRedirectPathAfterLogin(next ?? undefined, profile.role as AppRole),
    getAppUrl(),
  );

  return redirectWithAppSession(destination, sessionPayload);
}