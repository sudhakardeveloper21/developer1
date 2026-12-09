import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import type { SupabasePublicEnv } from "@/lib/env";
import {
  AUTH_USER_ID_COOKIE,
  authUserCookieOptions,
  isTrustedUserId,
  MIDDLEWARE_USER_ID_HEADER,
  stripIncomingMiddlewareAuthHeaders,
} from "@/lib/auth/middleware-user";

type CookieToSet = { name: string; value: string; options: CookieOptions };

function applyCookies(to: NextResponse, pending: CookieToSet[]) {
  pending.forEach(({ name, value, options }) => {
    to.cookies.set(name, value, options);
  });
}

/**
 * Refreshes the Supabase session and returns the response with updated auth cookies.
 */
export async function updateSession(
  request: NextRequest,
  env: SupabasePublicEnv,
  pathname: string,
): Promise<{ response: NextResponse; user: User | null }> {
  const requestHeaders = new Headers(request.headers);
  stripIncomingMiddlewareAuthHeaders(requestHeaders);
  requestHeaders.set("x-pathname", pathname);

  let pendingCookies: CookieToSet[] = [];
  const secure = request.nextUrl.protocol === "https:";

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        pendingCookies = cookiesToSet;
        applyCookies(response, cookiesToSet);
      },
    },
  });

  let user: User | null = null;
  const first = await supabase.auth.getUser();
  user = first.data.user;

  if (!user) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await supabase.auth.refreshSession();
      const retry = await supabase.auth.getUser();
      user = retry.data.user;
    }
  }

  const trustedFromRequest = request.cookies.get(AUTH_USER_ID_COOKIE)?.value;
  const hasSupabaseSessionCookie = request.cookies
    .getAll()
    .some((c) => c.name.includes("-auth-token"));

  if (user && isTrustedUserId(user.id)) {
    requestHeaders.set(MIDDLEWARE_USER_ID_HEADER, user.id);
    const nextResponse = NextResponse.next({
      request: { headers: requestHeaders },
    });
    applyCookies(nextResponse, pendingCookies);
    nextResponse.cookies.set(AUTH_USER_ID_COOKIE, user.id, authUserCookieOptions(secure));
    response = nextResponse;
  } else if (isTrustedUserId(trustedFromRequest)) {
    requestHeaders.set(MIDDLEWARE_USER_ID_HEADER, trustedFromRequest);
    const nextResponse = NextResponse.next({
      request: { headers: requestHeaders },
    });
    applyCookies(nextResponse, pendingCookies);
    nextResponse.cookies.set(
      AUTH_USER_ID_COOKIE,
      trustedFromRequest,
      authUserCookieOptions(secure),
    );
    response = nextResponse;
  } else if (!hasSupabaseSessionCookie) {
    response.cookies.delete(AUTH_USER_ID_COOKIE);
  }

  return { response, user };
}