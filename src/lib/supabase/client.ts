import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser client for OTP *send* only. Session lives in HttpOnly cookies set by
 * `/api/auth/complete-sign-in` — do not persist auth in document cookies here.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}