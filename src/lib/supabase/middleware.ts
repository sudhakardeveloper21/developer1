import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import type { SupabasePublicEnv } from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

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
 * Refreshes session and forwards attestation headers so Server Components
 * see the same user middleware validated (Next.js / Supabase SSR edge case).
 */
export async function refreshSession(
  request: NextRequest,
  env: SupabasePublicEnv,
  pathname: string,
): Promise<SessionRefreshResult> {
  let response = NextResponse.next({ request });
  const hadAuthCookies = hasAuthCookie(request);
  let refreshedAuthCookies = false;

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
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

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  if (user?.id) {
    requestHeaders.set("x-auth-user-id", user.id);
    if (user.email) requestHeaders.set("x-auth-email", user.email);
  }

  // Next.js only forwards Cookie from this header object, not from request.cookies
  // mutations — rebuild it after refresh so Server Components see the session.
  const cookieHeader = request.cookies
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  if (cookieHeader) {
    requestHeaders.set("cookie", cookieHeader);
  }

  const responseCookies = response.cookies.getAll();

  response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  responseCookies.forEach((cookie) => {
    response.cookies.set(cookie);
  });

  authDiag("middleware.getUser", {
    pathname,
    hadAuthCookies,
    hasUser: Boolean(user),
    refreshedAuthCookies,
    attested: Boolean(user?.id),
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