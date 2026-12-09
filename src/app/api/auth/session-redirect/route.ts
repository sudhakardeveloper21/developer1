import { NextResponse, type NextRequest } from "next/server";
import { lookupSessionProfile } from "@/lib/auth/session";
import { ensureDemoPortalProfile } from "@/lib/auth/ensure-demo-portal-profile";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import { mergeSessionCookiesFromRequest } from "@/lib/supabase/route-session";
import { createClient } from "@/lib/supabase/server";

function loginRedirect(request: NextRequest, error: string | null, next?: string | null) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  const params = new URLSearchParams();
  if (error && error !== "sign_in") {
    params.set("error", error);
  }
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    params.set("next", next);
  }
  url.search = params.toString();
  return url;
}

/** Post-login: redirect to role dashboard when session + profile are valid. */
export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get("next");
  const wantsRedirect = request.nextUrl.searchParams.get("redirect") !== "0";

  let result = await lookupSessionProfile();

  if (result.status === "not_found" || result.status === "inactive") {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.email) {
      const linked = await ensureDemoPortalProfile(user.id, user.email);
      if (linked) {
        result = await lookupSessionProfile();
      }
    }
  }

  if (result.status === "no_session") {
    if (wantsRedirect) {
      return mergeSessionCookiesFromRequest(
        request,
        NextResponse.redirect(loginRedirect(request, null, next)),
      );
    }
    return NextResponse.json(
      { error: "no_session", message: "Sign-in session was not found. Try signing in again." },
      { status: 401 },
    );
  }

  if (result.status === "db_error") {
    if (wantsRedirect) {
      return mergeSessionCookiesFromRequest(
        request,
        NextResponse.redirect(loginRedirect(request, "profile_access", next)),
      );
    }
    return NextResponse.json(
      {
        error: "profile_access_denied",
        message: "Could not load your profile. If this continues, contact support.",
      },
      { status: 403 },
    );
  }

  if (result.status === "not_found") {
    if (wantsRedirect) {
      return mergeSessionCookiesFromRequest(
        request,
        NextResponse.redirect(loginRedirect(request, "profile_missing", next)),
      );
    }
    return NextResponse.json(
      { error: "profile_missing", message: "No staff or client profile exists for this account yet." },
      { status: 403 },
    );
  }

  if (result.status === "inactive") {
    if (wantsRedirect) {
      return mergeSessionCookiesFromRequest(
        request,
        NextResponse.redirect(loginRedirect(request, "profile_inactive", next)),
      );
    }
    return NextResponse.json(
      { error: "profile_inactive", message: "Your account is inactive." },
      { status: 403 },
    );
  }

  if (result.status !== "ok") {
    return NextResponse.json({ error: "unknown" }, { status: 500 });
  }
  const path = safeRedirectPathAfterLogin(next ?? undefined, result.profile.role);

  if (wantsRedirect) {
    return mergeSessionCookiesFromRequest(request, NextResponse.redirect(new URL(path, request.url)));
  }

  return NextResponse.json({ path });
}