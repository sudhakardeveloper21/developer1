import { NextResponse, type NextRequest } from "next/server";
import { authAbsoluteUrl, getSupabasePublicEnv, resolveAppUrlForAuth } from "@/lib/env";
import { redirectWithAppSession } from "@/lib/auth/app-session-redirect";
import {
  resolveCompleteSession,
  safeNextPath,
} from "@/lib/auth/resolve-complete-session";
import { supabaseSessionFromAppPayload } from "@/lib/auth/app-session-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Login callback at /auth/complete — Route Handler only.
 *
 * Next.js does not allow cookies().set() in page.tsx, layouts, or Server Components
 * (especially before redirect()). OAuth `?code=` exchange lives in /auth/callback.
 *
 * This handler resolves a signed handoff (`cc` or `sid` query), writes session cookies
 * on the NextResponse, then redirects to the dashboard.
 */
export async function GET(request: NextRequest) {
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);
  const url = request.nextUrl;
  const sp = url.searchParams;

  const hasHandoff = Boolean(sp.get("cc")?.trim() || sp.get("sid")?.trim());
  if (!hasHandoff) {
    const loginUrl = authAbsoluteUrl(appBase, "/login");
    loginUrl.searchParams.set("error", "missing_code");
    return NextResponse.redirect(loginUrl, 303);
  }

  const payload = await resolveCompleteSession({
    cc: sp.get("cc"),
    sid: sp.get("sid"),
    exp: sp.get("exp"),
    sig: sp.get("sig"),
  });

  if (!payload) {
    const loginUrl = authAbsoluteUrl(appBase, "/login");
    loginUrl.searchParams.set("error", "session_invalid");
    return NextResponse.redirect(loginUrl, 303);
  }

  const next = safeNextPath(sp.get("next"));
  const destination = authAbsoluteUrl(appBase, next);

  const env = getSupabasePublicEnv();
  let supabaseSession = null;
  if (env.ok) {
    try {
      supabaseSession = await supabaseSessionFromAppPayload(payload);
    } catch {
      supabaseSession = null;
    }
  }

  const response = redirectWithAppSession(
    destination,
    payload,
    supabaseSession,
    env.ok ? env.url : undefined,
  );
  response.headers.set("X-Auth-Complete", supabaseSession ? "ok" : "cc_only");
  return response;
}