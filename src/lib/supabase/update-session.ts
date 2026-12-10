import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabasePublicEnv } from "@/lib/env";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Official @supabase/ssr middleware session refresh.
 * Do not rebuild NextResponse with header-only request overrides — that drops cookies for RSC.
 */
export async function updateSession(
  request: NextRequest,
  env: SupabasePublicEnv,
  pathname?: string,
) {
  const requestHeaders = new Headers(request.headers);
  if (pathname) {
    requestHeaders.set("x-cc-pathname", pathname);
  }
  const forwardRequest = { headers: requestHeaders };

  let supabaseResponse = NextResponse.next({ request: forwardRequest });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request: forwardRequest });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  await supabase.auth.getUser();

  return supabaseResponse;
}