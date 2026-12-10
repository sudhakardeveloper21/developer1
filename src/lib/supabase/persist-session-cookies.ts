import type { Session } from "@supabase/supabase-js";
import type { CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextResponse as NextResponseType } from "next/server";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";
import { createChunks, DEFAULT_COOKIE_OPTIONS, stringToBase64URL } from "@supabase/ssr";
import { serialize } from "cookie";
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

function serializeSpec(spec: AuthCookieSpec): string {
  return serialize(spec.name, spec.value, {
    path: spec.options.path ?? "/",
    secure: spec.options.secure,
    sameSite: (spec.options.sameSite as "lax" | "strict" | "none" | undefined) ?? "lax",
    httpOnly: spec.options.httpOnly,
    maxAge: spec.options.maxAge,
  });
}

function applySpecs(
  specs: AuthCookieSpec[],
  apply: (name: string, value: string, options: CookieOptions) => void,
) {
  specs.forEach(({ name, value, options }) => apply(name, value, options));
}

export function countAuthTokenSpecs(specs: AuthCookieSpec[]): number {
  return specs.filter((c) => c.name.includes("-auth-token") && c.value).length;
}

/** Raw Set-Cookie headers on a 303 — most reliable on Vercel redirect responses. */
export function createSessionRedirectResponse(
  redirectTo: URL,
  supabaseUrl: string,
  session: Session,
): NextResponseType {
  const specs = buildSupabaseAuthCookieSpecs(supabaseUrl, session);
  const headers = new Headers();
  headers.set("Location", redirectTo.toString());
  headers.set("Cache-Control", "no-store");

  const setCount = countAuthTokenSpecs(specs);
  headers.set("X-Auth-Cookies-Set", String(setCount));

  for (const spec of specs) {
    headers.append("Set-Cookie", serializeSpec(spec));
  }

  return new NextResponse(null, { status: 303, headers });
}

export function persistSupabaseSessionOnResponse(
  response: NextResponseType,
  supabaseUrl: string,
  session: Session,
): void {
  applySpecs(buildSupabaseAuthCookieSpecs(supabaseUrl, session), (name, value, options) => {
    response.cookies.set(name, value, options);
  });
}

export function persistSupabaseSessionOnCookieStore(
  cookieStore: Pick<ReadonlyRequestCookies, "set">,
  supabaseUrl: string,
  session: Session,
): void {
  applySpecs(buildSupabaseAuthCookieSpecs(supabaseUrl, session), (name, value, options) => {
    cookieStore.set(name, value, options);
  });
}

export function countSupabaseAuthCookiesOnResponse(response: NextResponseType): number {
  return response.cookies.getAll().filter((c) => c.name.includes("-auth-token") && c.value).length;
}

export function clearSupabaseAuthCookiesOnResponse(response: NextResponseType, supabaseUrl: string): void {
  const key = supabaseAuthStorageKey(supabaseUrl);
  const merged = { ...DEFAULT_COOKIE_OPTIONS, ...supabaseAuthCookieOptions() };
  const clearOpts = { ...merged, maxAge: 0 };
  response.cookies.set(key, "", clearOpts);
  for (let i = 0; i < 8; i++) {
    response.cookies.set(`${key}.${i}`, "", clearOpts);
  }
}