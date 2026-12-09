import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import {
  AUTH_USER_ID_COOKIE,
  isTrustedUserId,
  MIDDLEWARE_USER_ID_HEADER,
} from "@/lib/auth/middleware-user";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Component — ignore
          }
        },
      },
    },
  );
}

/** User id validated in middleware for this request (avoids stale Supabase cookie reads). */
export async function trustedAuthUserId(): Promise<string | null> {
  const h = await headers();
  const fromHeader = h.get(MIDDLEWARE_USER_ID_HEADER);
  if (isTrustedUserId(fromHeader)) return fromHeader;

  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(AUTH_USER_ID_COOKIE)?.value;
  if (isTrustedUserId(fromCookie)) return fromCookie;

  return null;
}

/** @deprecated use trustedAuthUserId */
export async function middlewareValidatedUserId(): Promise<string | null> {
  return trustedAuthUserId();
}