/** Set only in Edge middleware after Supabase validates the session (never trust from clients). */
export const MIDDLEWARE_USER_ID_HEADER = "x-auth-user-id";

export function stripIncomingMiddlewareAuthHeaders(headers: Headers) {
  headers.delete(MIDDLEWARE_USER_ID_HEADER);
}