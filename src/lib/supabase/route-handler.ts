import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "@/lib/env";
import { NextResponse } from "next/server";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/** Supabase client for Route Handlers (can read/write auth cookies). */
export async function createRouteHandlerClient(response: NextResponse) {
  const env = getSupabasePublicEnv();
  if (!env.ok) throw new Error("Supabase not configured");

  const cookieStore = await cookies();

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
          response.cookies.set(name, value, options);
        });
      },
    },
  });
}