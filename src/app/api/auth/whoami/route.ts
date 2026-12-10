import { NextResponse, type NextRequest } from "next/server";
import { lookupSessionProfile } from "@/lib/auth/session";
import { APP_SESSION_COOKIE, readAppSessionFromCookies } from "@/lib/auth/app-session";
import { createClient } from "@/lib/supabase/server";
import {
  getConfiguredAppUrl,
  getSessionSigningSecret,
  hasServiceRoleKey,
  resolveAppUrlForAuth,
} from "@/lib/env";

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

  const configuredAppUrl = getConfiguredAppUrl();
  const resolvedAppUrl = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);

  let sessionVersion: number | null = null;
  if (appSession) sessionVersion = appSession.v;

  return NextResponse.json({
    routeGetUser: Boolean(user?.id),
    profileStatus: profile.status,
    authCookieCount: supabaseAuthCookieCount,
    appSession: Boolean(appSession),
    sessionVersion,
    appSessionCookieName: APP_SESSION_COOKIE,
    host: request.nextUrl.host,
    config: {
      nextPublicAppUrlSet: Boolean(configuredAppUrl),
      resolvedAppUrl,
      sessionSecretSet: Boolean(getSessionSigningSecret()),
      serviceRoleSet: hasServiceRoleKey(),
    },
  });
}