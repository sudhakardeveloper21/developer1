import { NextResponse, type NextRequest } from "next/server";
import { lookupSessionProfile } from "@/lib/auth/session";
import { APP_SESSION_COOKIE, readAppSessionFromCookies } from "@/lib/auth/app-session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const appSession = readAppSessionFromCookies(request.cookies);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = await lookupSessionProfile();
  const supabaseAuthCookieCount = request.cookies
    .getAll()
    .filter((c) => c.name.includes("-auth-token"))
    .length;

  return NextResponse.json({
    routeGetUser: Boolean(user?.id),
    profileStatus: profile.status,
    authCookieCount: supabaseAuthCookieCount,
    appSession: Boolean(appSession),
    appSessionCookieName: APP_SESSION_COOKIE,
    host: request.nextUrl.host,
  });
}