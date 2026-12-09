import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/** Supabase client for route handlers — read request cookies, write response cookies. */
export function createRouteHandlerClient(request: NextRequest, response: NextResponse) {
  const env = getSupabasePublicEnv();
  if (!env.ok) throw new Error("Supabase not configured");

  return createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });
}