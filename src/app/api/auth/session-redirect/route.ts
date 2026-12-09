import { NextResponse, type NextRequest } from "next/server";
import { ensureDemoPortalProfile } from "@/lib/auth/ensure-demo-portal-profile";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { authDiag } from "@/lib/auth/diagnostics";
import { getAppUrl } from "@/lib/env";
import type { AppRole } from "@/lib/constants/roles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function loginUrl(next?: string | null, error?: string | null) {
  const url = new URL("/login", getAppUrl());
  if (error && error !== "sign_in") url.searchParams.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return url;
}

function accountIssueUrl(code: string, next?: string | null) {
  const url = new URL("/auth/account-issue", getAppUrl());
  url.searchParams.set("code", code);
  if (next?.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return url;
}

function copySetCookieHeaders(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

/** Post-login: verify session cookies + profile, then redirect to the correct dashboard. */
export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get("next");
  const wantsRedirect = request.nextUrl.searchParams.get("redirect") !== "0";

  const probe = NextResponse.json({ ok: true });
  const supabase = createRouteHandlerClient(request, probe);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const redirectWithSession = (url: URL) => {
    const response = NextResponse.redirect(url, 303);
    copySetCookieHeaders(probe, response);
    return response;
  };

  if (!user?.id) {
    authDiag("session-redirect.noUser", {});
    if (wantsRedirect) return redirectWithSession(loginUrl(next, "session_invalid"));
    return NextResponse.json({ error: "no_session" }, { status: 401 });
  }

  let { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, org_id, email, full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.id && user.email) {
    const linked = await ensureDemoPortalProfile(user.id, user.email);
    if (linked) {
      const retry = await supabase
        .from("users")
        .select("id, org_id, email, full_name, role, is_active")
        .eq("id", user.id)
        .maybeSingle();
      profile = retry.data;
      profileError = retry.error;
    }
  }

  if (profileError) {
    authDiag("session-redirect.profileError", { code: profileError.code });
    if (wantsRedirect) return redirectWithSession(accountIssueUrl("profile_access", next));
    return NextResponse.json({ error: "profile_access" }, { status: 403 });
  }

  if (!profile?.id) {
    if (wantsRedirect) return redirectWithSession(accountIssueUrl("profile_missing", next));
    return NextResponse.json({ error: "profile_missing" }, { status: 403 });
  }

  if (profile.is_active === false) {
    if (wantsRedirect) return redirectWithSession(accountIssueUrl("profile_inactive", next));
    return NextResponse.json({ error: "profile_inactive" }, { status: 403 });
  }

  const role = profile.role as AppRole;
  const path = safeRedirectPathAfterLogin(next ?? undefined, role);
  authDiag("session-redirect.ok", { path, role, userId: user.id });

  if (wantsRedirect) return redirectWithSession(new URL(path, getAppUrl()));

  return NextResponse.json({ path });
}