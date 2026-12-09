import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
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

export async function refreshSession(
  request: NextRequest,
  env: SupabasePublicEnv,
  pathname: string,
): Promise<SessionRefreshResult> {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const hadAuthCookies = hasAuthCookie(request);

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request: { headers: requestHeaders },
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  authDiag("middleware.getUser", {
    pathname,
    hadAuthCookies,
    hasUser: Boolean(user),
    errorCode: userError?.code,
    errorMessage: userError?.message,
  });

  return {
    response,
    user: user ?? null,
    hadAuthCookies,
  };
}

/** Copy session cookies onto a redirect (required by Supabase SSR). */
export function withSessionCookies(target: NextResponse, session: NextResponse): NextResponse {
  session.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  return target;
}