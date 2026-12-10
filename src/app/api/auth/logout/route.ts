import { NextResponse, type NextRequest } from "next/server";
import { authAbsoluteUrl, getSupabasePublicEnv, resolveAppUrlForAuth } from "@/lib/env";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { clearSupabaseAuthCookiesOnResponse } from "@/lib/supabase/persist-session-cookies";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);
  const login = authAbsoluteUrl(appBase, "/login");
  const response = NextResponse.redirect(login, 303);

  const env = getSupabasePublicEnv();
  if (env.ok) {
    clearSupabaseAuthCookiesOnResponse(response, env.url);
    try {
      const supabase = createRouteHandlerClient(request, response);
      await supabase.auth.signOut();
    } catch {
      // cookies cleared
    }
  }

  return response;
}