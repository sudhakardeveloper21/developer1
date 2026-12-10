import { NextResponse, type NextRequest } from "next/server";
import { authAbsoluteUrl, getSupabasePublicEnv, resolveAppUrlForAuth } from "@/lib/env";
import { redirectClearingAppSession } from "@/lib/auth/app-session-redirect";
import { readAppSessionFromCookies } from "@/lib/auth/app-session";
import { revokeServerAppSession } from "@/lib/auth/app-session-store";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { clearSupabaseAuthCookiesOnResponse } from "@/lib/supabase/persist-session-cookies";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const appSession = readAppSessionFromCookies(request.cookies);
  if (appSession?.v === 3) {
    await revokeServerAppSession(appSession.sid);
  }

  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);
  const login = authAbsoluteUrl(appBase, "/login");
  const response = redirectClearingAppSession(login);

  const env = getSupabasePublicEnv();
  if (env.ok) {
    clearSupabaseAuthCookiesOnResponse(response, env.url);
    try {
      const supabase = createRouteHandlerClient(request, response);
      await supabase.auth.signOut();
    } catch {
      // cookies already cleared
    }
  }

  return response;
}