import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import type { SupabasePublicEnv } from "@/lib/env";
import {
  MIDDLEWARE_USER_ID_HEADER,
  stripIncomingMiddlewareAuthHeaders,
} from "@/lib/auth/middleware-user";

type CookieToSet = { name: string; value: string; options: CookieOptions };

function copyResponseCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie.name, cookie.value);
  });
}

/**
 * Refreshes the Supabase session and returns the response with updated auth cookies.
 * Edge-safe: never imports Node-only modules.
 */
export async function updateSession(
  request: NextRequest,
  env: SupabasePublicEnv,
  pathname: string,
): Promise<{ response: NextResponse; user: User | null }> {
  const requestHeaders = new Headers(request.headers);
  stripIncomingMiddlewareAuthHeaders(requestHeaders);
  requestHeaders.set("x-pathname", pathname);

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  let pendingCookies: CookieToSet[] = [];

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        pendingCookies = cookiesToSet;
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    requestHeaders.set(MIDDLEWARE_USER_ID_HEADER, user.id);
    const nextResponse = NextResponse.next({
      request: { headers: requestHeaders },
    });
    if (pendingCookies.length) {
      pendingCookies.forEach(({ name, value, options }) => {
        nextResponse.cookies.set(name, value, options);
      });
    } else {
      copyResponseCookies(response, nextResponse);
    }
    response = nextResponse;
  }

  return { response, user };
}