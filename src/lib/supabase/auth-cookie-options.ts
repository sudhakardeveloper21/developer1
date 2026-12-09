import type { CookieOptions } from "@supabase/ssr";

export function supabaseAuthCookieOptions(): CookieOptions {
  return {
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  };
}