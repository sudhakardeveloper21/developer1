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
export async function establishServerSessionAndRedirect(nextPath?: string): Promise<
  "ok" | "no_session"
> {
  const res = await fetch("/api/auth/establish-session", {
    method: "POST",
    credentials: "same-origin",
  });
  if (!res.ok) {
    return "no_session";
  }
  window.location.assign(sessionRedirectUrl(nextPath));
  return "ok";
}