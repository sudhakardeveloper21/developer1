export async function completeSignInWithTokens(
  session: { access_token: string; refresh_token: string },
  nextPath?: string,
): Promise<"ok" | "no_session" | "redirect_failed"> {
  const params = new URLSearchParams();
  if (nextPath?.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  const qs = params.toString();
  const url = qs ? `/api/auth/complete-sign-in?${qs}` : "/api/auth/complete-sign-in";

  const res = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    }),
  });

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get("Location");
    if (location) {
      window.location.assign(location);
      return "ok";
    }
    return "redirect_failed";
  }

  if (res.ok) {
    return "ok";
  }

  return "no_session";
}