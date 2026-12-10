import { NextResponse, type NextRequest } from "next/server";
import { authAbsoluteUrl, resolveAppUrlForAuth } from "@/lib/env";
import { verifyLoginHandoff } from "@/lib/auth/login-handoff";
import { htmlRedirectWithAppSession } from "@/lib/auth/app-session-redirect";
import type { AppSessionPayload } from "@/lib/auth/app-session-core";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import type { AppRole } from "@/lib/constants/roles";
import { tryCreateAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Second hop after login: set cc_session on a non-/api URL (some CDNs strip Set-Cookie on API routes).
 */
export async function GET(request: NextRequest) {
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);
  const sid = request.nextUrl.searchParams.get("sid")?.trim() ?? "";
  const exp = Number(request.nextUrl.searchParams.get("exp"));
  const sig = request.nextUrl.searchParams.get("sig")?.trim() ?? "";
  const next = request.nextUrl.searchParams.get("next");

  const loginUrl = authAbsoluteUrl(appBase, "/login");
  loginUrl.searchParams.set("error", "session_invalid");

  if (!verifyLoginHandoff(sid, exp, sig)) {
    return NextResponse.redirect(loginUrl, 303);
  }

  const admin = tryCreateAdminClient();
  if (!admin) {
    return NextResponse.redirect(loginUrl, 303);
  }

  const { data: row, error } = await admin
    .from("app_sessions")
    .select("user_id, expires_at")
    .eq("id", sid)
    .maybeSingle();

  if (error || !row?.user_id) {
    return NextResponse.redirect(loginUrl, 303);
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    return NextResponse.redirect(loginUrl, 303);
  }

  const { data: profile } = await admin
    .from("users")
    .select("role")
    .eq("id", row.user_id)
    .maybeSingle();

  const role = (profile?.role ?? "staff") as AppRole;
  const path = safeRedirectPathAfterLogin(next ?? undefined, role);
  const destination = authAbsoluteUrl(appBase, path);

  const payload: AppSessionPayload = {
    v: 3,
    sid,
    sub: row.user_id,
    exp,
  };

  return htmlRedirectWithAppSession(destination, payload);
}