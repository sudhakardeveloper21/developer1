import { createClient as createSupabaseJs } from "@supabase/supabase-js";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "@/lib/env";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";
import { readAppSessionFromCookies } from "@/lib/auth/app-session";
import { accessTokenForAppSession } from "@/lib/auth/app-session-store";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    throw new Error("Supabase public env is not configured");
  }

  const cookieStore = await cookies();
  const appSession = readAppSessionFromCookies(cookieStore);

  if (appSession) {
    const accessToken = await accessTokenForAppSession(appSession);
    if (accessToken) {
      return createSupabaseJs(env.url, env.anonKey, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
  }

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
          // Server Components cannot always write cookies; middleware handles refresh.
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