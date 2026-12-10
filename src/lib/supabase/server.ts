import { createClient as createSupabaseJs } from "@supabase/supabase-js";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "@/lib/env";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";
import { readAppSessionFromCookies } from "@/lib/auth/app-session";
import { accessTokenForAppSession } from "@/lib/auth/app-session-store";
import { authDiag } from "@/lib/auth/diagnostics";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    throw new Error("Supabase public env is not configured");
  }

  const cookieStore = await cookies();
  const hasSupabaseAuthCookies = cookieStore
    .getAll()
    .some((c) => c.name.includes("-auth-token") && c.value);

  // Prefer official @supabase/ssr cookies when present — middleware keeps them fresh.
  // Stale cc_session v2 refresh tokens must not override a valid Supabase cookie jar.
  if (hasSupabaseAuthCookies) {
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

  const appSession = readAppSessionFromCookies(cookieStore);

  if (appSession) {
    const accessToken = await accessTokenForAppSession(appSession);
    if (accessToken) {
      return createSupabaseJs(env.url, env.anonKey, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    authDiag("server.createClient.app_session_no_token", { v: appSession.v });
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