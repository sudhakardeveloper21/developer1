function actionUrl(nextPath?: string): string {
  const params = new URLSearchParams();
  if (nextPath?.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  const qs = params.toString();
  return qs ? `/api/auth/complete-sign-in?${qs}` : "/api/auth/complete-sign-in";
}

/** Native form POST so the browser applies Set-Cookie on the redirect response. */
export function submitCompleteSignInForm(
  session: { access_token: string; refresh_token: string },
  nextPath?: string,
): void {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = actionUrl(nextPath);

  const add = (name: string, value: string) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  };

  add("access_token", session.access_token);
  add("refresh_token", session.refresh_token);

  document.body.appendChild(form);
  form.submit();
}

/** Fetch fallback (e.g. resume on login without full navigation). */
export async function completeSignInWithTokens(
  session: { access_token: string; refresh_token: string },
  nextPath?: string,
): Promise<"ok" | "no_session" | "redirect_failed"> {
  const res = await fetch(actionUrl(nextPath), {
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