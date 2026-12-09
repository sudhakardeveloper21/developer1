import type { Session } from "@supabase/supabase-js";
import type { CookieOptions } from "@supabase/ssr";
import type { NextResponse } from "next/server";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";
import { createChunks, DEFAULT_COOKIE_OPTIONS, stringToBase64URL } from "@supabase/ssr";
import { supabaseAuthCookieOptions } from "@/lib/supabase/auth-cookie-options";

const BASE64_PREFIX = "base64-";

export type AuthCookieSpec = { name: string; value: string; options: CookieOptions };

export function supabaseAuthStorageKey(supabaseUrl: string): string {
  const ref = new URL(supabaseUrl).hostname.split(".")[0] ?? "auth";
  return `sb-${ref}-auth-token`;
}

export function buildSupabaseAuthCookieSpecs(supabaseUrl: string, session: Session): AuthCookieSpec[] {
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

  const specs: AuthCookieSpec[] = [
    { name: key, value: "", options: clearOpts },
    ...Array.from({ length: 8 }, (_, i) => ({
      name: `${key}.${i}`,
      value: "",
      options: clearOpts,
    })),
    ...createChunks(key, encoded).map(({ name, value }) => ({
      name,
      value,
      options: setOpts,
    })),
  ];

  return specs;
}

function applySpecs(
  specs: AuthCookieSpec[],
  apply: (name: string, value: string, options: CookieOptions) => void,
) {
  specs.forEach(({ name, value, options }) => apply(name, value, options));
}

/** Write Supabase auth cookies synchronously on a route handler redirect (serverless-safe). */
export function persistSupabaseSessionOnResponse(
  response: NextResponse,
  supabaseUrl: string,
  session: Session,
): void {
  applySpecs(buildSupabaseAuthCookieSpecs(supabaseUrl, session), (name, value, options) => {
    response.cookies.set(name, value, options);
  });
}

/** Next.js merges `cookies().set` into the outgoing Route Handler response (required on Vercel). */
export function persistSupabaseSessionOnCookieStore(
  cookieStore: Pick<ReadonlyRequestCookies, "set">,
  supabaseUrl: string,
  session: Session,
): void {
  applySpecs(buildSupabaseAuthCookieSpecs(supabaseUrl, session), (name, value, options) => {
    cookieStore.set(name, value, options);
  });
}

export function countSupabaseAuthCookiesOnResponse(response: NextResponse): number {
  return response.cookies.getAll().filter((c) => c.name.includes("-auth-token") && c.value).length;
}

export function countAuthTokenSpecs(specs: AuthCookieSpec[]): number {
  return specs.filter((c) => c.name.includes("-auth-token") && c.value).length;
}