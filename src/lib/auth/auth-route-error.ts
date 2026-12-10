import { NextResponse } from "next/server";

/** Sanitized server log — never pass secrets, tokens, OTPs, or cookie values. */
export function logAuthRouteError(
  route: string,
  err: unknown,
  context: Record<string, string | boolean | number | undefined> = {},
): void {
  const message = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "Error";
  const stack = err instanceof Error ? err.stack?.split("\n").slice(0, 4).join(" | ") : undefined;
  console.error(`[auth:${route}]`, { name, message, stack, ...context });
}

export function authConfigurationResponse(
  route: string,
  code: string,
  message: string,
): NextResponse {
  const res = NextResponse.json({ error: "configuration", code, message }, { status: 503 });
  res.headers.set("X-Auth-Error", code);
  return res;
}