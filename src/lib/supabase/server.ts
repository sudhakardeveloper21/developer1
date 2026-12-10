import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "@/lib/env";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/** Supabase SSR only (Phase 1 rebuild — no custom cc_session). */
export async function createClient() {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    throw new Error("Supabase public env is not configured");
  }

  const cookieStore = await cookies();

  return createServerClient(env.url, env.anonKey, {
    cookieOptions: supabaseAuthCookieOptions(),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Middleware refreshes sessions on navigation.
        }
      },
    },
  });
}

export async function getVerifiedUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return { user: data.user, error };
}