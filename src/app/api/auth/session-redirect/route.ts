import { NextResponse, type NextRequest } from "next/server";
import { lookupSessionProfile } from "@/lib/auth/session";
import { ensureDemoPortalProfile } from "@/lib/auth/ensure-demo-portal-profile";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import { createClient } from "@/lib/supabase/server";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { authDiag } from "@/lib/auth/diagnostics";
import { getAppUrl } from "@/lib/env";

function loginRedirect(request: NextRequest, error: string | null, next?: string | null) {
  const url = new URL("/login", getAppUrl());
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

function appOrigin(request: NextRequest) {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return request.nextUrl.origin;
  }
}

async function attachSessionToResponse(request: NextRequest, response: NextResponse) {
  const supabase = createRouteHandlerClient(request, response);
  await supabase.auth.getUser();
  return response;
}

/** Post-login: redirect to role dashboard when session + profile are valid. */
export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get("next");
  const wantsRedirect = request.nextUrl.searchParams.get("redirect") !== "0";

  let result = await lookupSessionProfile();

  authDiag("session-redirect.lookup", { status: result.status, wantsRedirect, next });

  if (result.status === "not_found" || result.status === "inactive") {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.email) {
      const linked = await ensureDemoPortalProfile(user.id, user.email);
      if (linked) {
        result = await lookupSessionProfile();
        authDiag("session-redirect.demo_linked", { status: result.status });
      }
    }
  }

  if (result.status === "no_session") {
    if (wantsRedirect) {
      const redirect = NextResponse.redirect(loginRedirect(request, null, next));
      return attachSessionToResponse(request, redirect);
    }
    return NextResponse.json(
      { error: "no_session", message: "Sign-in session was not found. Try signing in again." },
      { status: 401 },
    );
  }

  if (result.status === "db_error") {
    if (wantsRedirect) {
      const redirect = NextResponse.redirect(loginRedirect(request, "profile_access", next));
      return attachSessionToResponse(request, redirect);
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
      const redirect = NextResponse.redirect(loginRedirect(request, "profile_missing", next));
      return attachSessionToResponse(request, redirect);
    }
    return NextResponse.json(
      { error: "profile_missing", message: "No staff or client profile exists for this account yet." },
      { status: 403 },
    );
  }

  if (result.status === "inactive") {
    if (wantsRedirect) {
      const redirect = NextResponse.redirect(loginRedirect(request, "profile_inactive", next));
      return attachSessionToResponse(request, redirect);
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
  authDiag("session-redirect.ok", { path, role: result.profile.role });

  if (wantsRedirect) {
    const redirect = NextResponse.redirect(new URL(path, appOrigin(request)));
    return attachSessionToResponse(request, redirect);
  }

  return NextResponse.json({ path });
}