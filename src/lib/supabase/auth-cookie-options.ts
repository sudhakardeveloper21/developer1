import type { CookieOptions } from "@supabase/ssr";

export function supabaseAuthCookieOptions(): CookieOptions {
  const production = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  return {
    path: "/",
    sameSite: "lax",
    secure: production,
  };
}