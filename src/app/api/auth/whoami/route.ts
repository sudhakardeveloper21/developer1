import { NextResponse, type NextRequest } from "next/server";
import { lookupSessionProfile } from "@/lib/auth/session";
import { readAppSessionFromCookies } from "@/lib/auth/app-session";
import { APP_SESSION_COOKIE } from "@/lib/auth/app-session-cookie";
import { createClient } from "@/lib/supabase/server";
import {
  getConfiguredAppUrl,
  getSessionSigningSecret,
  hasServiceRoleKey,
  resolveAppUrlForAuth,
} from "@/lib/env";

export async function GET(request: NextRequest) {
  const rawCookie = request.cookies.get(APP_SESSION_COOKIE)?.value;
  const hadCcSessionCookie = Boolean(rawCookie);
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

  return NextResponse.json({
    authBuild: "20251210-v2-supabase-only",
    authMode: "supabase_ssr_only",
    routeGetUser: Boolean(user?.id),
    profileStatus: profile.status,
    authCookieCount: supabaseAuthCookieCount,
    appSession: Boolean(appSession),
    hadCcSessionCookie,
    ccSessionDecodeOk: Boolean(appSession),
    sessionVersion: appSession?.v ?? null,
    appSessionCookieName: APP_SESSION_COOKIE,
    host: request.nextUrl.host,
    forwardedHost: request.headers.get("x-forwarded-host"),
    cookieProbeNames: request.cookies
      .getAll()
      .map((c) => c.name)
      .filter((n) => n.startsWith("cc_")),
    config: {
      nextPublicAppUrlSet: Boolean(configuredAppUrl),
      resolvedAppUrl,
      sessionSecretSet: Boolean(getSessionSigningSecret()),
      serviceRoleSet: hasServiceRoleKey(),
    },
    hint: hadCcSessionCookie
      ? appSession
        ? "Cookie present and valid."
        : "Cookie sent but signature invalid or expired — re-login."
      : "No cc_session cookie on this request — open this URL in the same tab after OTP login.",
  });
}