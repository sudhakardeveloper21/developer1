import type { CookieOptions } from "@supabase/ssr";
import { isProductionCookieContext } from "@/lib/env";

export function supabaseAuthCookieOptions(): CookieOptions {
  return {
    path: "/",
    sameSite: "lax",
    secure: isProductionCookieContext(),
  };
}