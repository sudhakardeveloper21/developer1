import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Refreshes the Supabase session on a Route Handler response so auth cookies
 * stay in sync after client-side verifyOtp / signInWithPassword.
 */
export async function mergeSessionCookiesFromRequest(
  request: NextRequest,
  response: NextResponse,
): Promise<NextResponse> {
  const env = getSupabasePublicEnv();
  if (!env.ok) return response;

  const supabase = createServerClient(env.url, env.anonKey, {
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

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await supabase.auth.refreshSession();
      await supabase.auth.getUser();
    }
  }
  return response;
}