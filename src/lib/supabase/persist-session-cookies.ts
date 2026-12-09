import type { Session } from "@supabase/supabase-js";
import type { NextResponse } from "next/server";
import { createChunks, DEFAULT_COOKIE_OPTIONS, stringToBase64URL } from "@supabase/ssr";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

const BASE64_PREFIX = "base64-";

export function supabaseAuthStorageKey(supabaseUrl: string): string {
  const ref = new URL(supabaseUrl).hostname.split(".")[0] ?? "auth";
  return `sb-${ref}-auth-token`;
}

/** Write Supabase auth cookies synchronously on a route handler redirect (serverless-safe). */
export function persistSupabaseSessionOnResponse(
  response: NextResponse,
  supabaseUrl: string,
  session: Session,
): void {
  const key = supabaseAuthStorageKey(supabaseUrl);
  const stored = JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    expires_in: session.expires_in,
    token_type: session.token_type,
    user: session.user,
  });

  const encoded = BASE64_PREFIX + stringToBase64URL(stored);
  const merged = { ...DEFAULT_COOKIE_OPTIONS, ...supabaseAuthCookieOptions() };
  const clearOpts = { ...merged, maxAge: 0 };
  const setOpts = { ...merged, maxAge: DEFAULT_COOKIE_OPTIONS.maxAge };

  response.cookies.set(key, "", clearOpts);
  for (let i = 0; i < 8; i += 1) {
    response.cookies.set(`${key}.${i}`, "", clearOpts);
  }

  createChunks(key, encoded).forEach(({ name, value }) => {
    response.cookies.set(name, value, setOpts);
  });
}

export function countSupabaseAuthCookiesOnResponse(response: NextResponse): number {
  return response.cookies.getAll().filter((c) => c.name.includes("-auth-token")).length;
}