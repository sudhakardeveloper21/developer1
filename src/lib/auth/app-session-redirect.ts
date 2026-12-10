import { NextResponse } from "next/server";
import {
  buildAppSessionClearCookieHeader,
  buildAppSessionSetCookieHeader,
  encodeAppSession,
  cookieOptions,
  type AppSessionPayload,
} from "@/lib/auth/app-session";
import { APP_SESSION_COOKIE } from "@/lib/auth/app-session-cookie";

function sessionModeHeader(payload: AppSessionPayload): string {
  if (payload.v === 3) return "cc_session_v3";
  if (payload.v === 2) return "cc_session_v2";
  return "cc_session";
}

function applySessionCookie(response: NextResponse, payload: AppSessionPayload): void {
  const value = encodeAppSession(payload);
  const opts = cookieOptions();
  response.cookies.set(APP_SESSION_COOKIE, value, {
    path: opts.path,
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    maxAge: opts.maxAge,
  });
  response.headers.append("Set-Cookie", buildAppSessionSetCookieHeader(payload));
  response.headers.set("X-Auth-Cookies-Set", "1");
  response.headers.set("X-Session-Mode", sessionModeHeader(payload));
  response.headers.set("X-Cc-Session-Bytes", String(Buffer.byteLength(value, "utf8")));
}

/** 303 redirect with session cookie (Next.js cookies + raw Set-Cookie for reverse proxies). */
export function redirectWithAppSession(redirectTo: URL, payload: AppSessionPayload): NextResponse {
  const response = NextResponse.redirect(redirectTo, 303);
  response.headers.set("Cache-Control", "no-store");
  applySessionCookie(response, payload);
  return response;
}

/**
 * HTML 200 + auto-redirect — some hosts strip Set-Cookie on 303 responses.
 * Use for login form POST (OTP / password).
 */
export function htmlRedirectWithAppSession(redirectTo: URL, payload: AppSessionPayload): NextResponse {
  const target = redirectTo.toString();
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta http-equiv="refresh" content="0;url=${target.replace(/"/g, "&quot;")}"/><title>Signing in</title></head><body><p>Signing you in… <a href="${target.replace(/"/g, "&quot;")}">Continue</a></p><script>location.replace(${JSON.stringify(target)});</script></body></html>`;
  const response = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
  applySessionCookie(response, payload);
  return response;
}

export function redirectClearingAppSession(redirectTo: URL): NextResponse {
  const response = NextResponse.redirect(redirectTo, 303);
  response.cookies.set(APP_SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  response.headers.append("Set-Cookie", buildAppSessionClearCookieHeader());
  return response;
}