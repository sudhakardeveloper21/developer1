/** Set only in Edge middleware after Supabase validates the session (never trust from clients). */
export const MIDDLEWARE_USER_ID_HEADER = "x-auth-user-id";

/** Fallback when request headers do not forward; set/cleared only by middleware + logout. */
export const AUTH_USER_ID_COOKIE = "cc-auth-uid";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function stripIncomingMiddlewareAuthHeaders(headers: Headers) {
  headers.delete(MIDDLEWARE_USER_ID_HEADER);
}

export function isTrustedUserId(value: string | null | undefined): value is string {
  return Boolean(value && UUID_RE.test(value));
}

export function authUserCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  };
}