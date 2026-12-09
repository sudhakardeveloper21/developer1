/** POST verified Supabase tokens so the server can set HttpOnly auth cookies. */
export async function establishServerSession(session: {
  access_token: string;
  refresh_token: string;
}): Promise<Response> {
  return fetch("/api/auth/establish-session", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    }),
  });
}