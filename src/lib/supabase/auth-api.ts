import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/env";

/** Stateless Supabase Auth API client (no cookie storage). Use for OTP verify/send in route handlers. */
export function createAuthApiClient() {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    throw new Error("Supabase not configured");
  }
  return createClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}