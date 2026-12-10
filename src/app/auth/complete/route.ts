import { NextResponse, type NextRequest } from "next/server";
import { authAbsoluteUrl, getSupabasePublicEnv, resolveAppUrlForAuth } from "@/lib/env";
import { htmlRedirectWithAppSession } from "@/lib/auth/app-session-redirect";
import {
  resolveCompleteSession,
  safeNextPath,
} from "@/lib/auth/resolve-complete-session";
import { supabaseSessionFromAppPayload } from "@/lib/auth/app-session-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Login handoff: set cc_session in a Route Handler (not a page — Next.js forbids cookies() there). */
export async function GET(request: NextRequest) {
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);
  const sp = request.nextUrl.searchParams;

  const payload = await resolveCompleteSession({
    cc: sp.get("cc"),
    sid: sp.get("sid"),
    exp: sp.get("exp"),
    sig: sp.get("sig"),
  });

  const loginUrl = authAbsoluteUrl(appBase, "/login");
  loginUrl.searchParams.set("error", "session_invalid");

  if (!payload) {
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

  const response = htmlRedirectWithAppSession(
    destination,
    payload,
    supabaseSession,
    env.ok ? env.url : undefined,
  );
  response.headers.set("X-Auth-Complete", supabaseSession ? "ok" : "cc_only");
  return response;
}