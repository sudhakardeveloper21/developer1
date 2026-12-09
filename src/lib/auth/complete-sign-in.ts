/** Build session-redirect URL after successful authentication. */
export function sessionRedirectUrl(nextPath?: string): string {
  const params = new URLSearchParams();
  if (nextPath?.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  const q = params.toString();
  return q ? `/api/auth/session-redirect?${q}` : "/api/auth/session-redirect";
}

/** Bridge browser Supabase session to server cookies, then navigate. */
export async function establishServerSessionAndRedirect(
  session: { access_token: string; refresh_token: string },
  nextPath?: string,
): Promise<"ok" | "no_session"> {
  const { establishServerSession } = await import("@/lib/auth/establish-session-client");
  const res = await establishServerSession(session);
  if (!res.ok) {
    return "no_session";
  }
  window.location.assign(sessionRedirectUrl(nextPath));
  return "ok";
}