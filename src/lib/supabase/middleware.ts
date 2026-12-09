import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import type { SupabasePublicEnv } from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";

type CookieToSet = { name: string; value: string; options: CookieOptions };

function hasAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.includes("-auth-token"));
}

export type SessionRefreshResult = {
  response: NextResponse;
  user: User | null;
  hadAuthCookies: boolean;
};

/**
 * Refreshes Supabase auth and forwards updated cookies on the request object.
 * @see https://supabase.com/docs/guides/auth/server-side/nextjs
 */
export async function refreshSession(
  request: NextRequest,
  env: SupabasePublicEnv,
  pathname: string,
): Promise<SessionRefreshResult> {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  let refreshedAuthCookies = false;
  let response = NextResponse.next({ request });

  const hadAuthCookies = hasAuthCookie(request);

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        refreshedAuthCookies = true;
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  let {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user && hadAuthCookies) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) {
      await supabase.auth.refreshSession();
      ({
        data: { user },
        error: userError,
      } = await supabase.auth.getUser());
    }
  }

  if (!refreshedAuthCookies) {
    response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  authDiag("middleware.getUser", {
    pathname,
    hadAuthCookies,
    hasUser: Boolean(user),
    refreshedAuthCookies,
    errorCode: userError?.code,
    errorMessage: userError?.message,
  });

  return {
    response,
    user: user ?? null,
    hadAuthCookies,
  };
}

export function withSessionCookies(target: NextResponse, session: NextResponse): NextResponse {
  session.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  return target;
}