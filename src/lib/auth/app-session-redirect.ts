import { NextResponse } from "next/server";
import type { Session } from "@supabase/supabase-js";
import {
  buildAppSessionClearCookieHeader,
  encodeAppSession,
  cookieOptions,
  type AppSessionPayload,
} from "@/lib/auth/app-session";
import { APP_SESSION_COOKIE } from "@/lib/auth/app-session-cookie";
import { persistSupabaseSessionOnResponse } from "@/lib/supabase/persist-session-cookies";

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
  response.headers.set("X-Auth-Cookies-Set", "1");
  response.headers.set("X-Session-Mode", sessionModeHeader(payload));
  response.headers.set("X-Cc-Session-Bytes", String(Buffer.byteLength(value, "utf8")));
}

/** Attach cc_session + optional Supabase SSR cookies on a Route Handler response. */
export function attachAppSessionCookies(
  response: NextResponse,
  payload: AppSessionPayload,
  supabaseSession?: Session | null,
  supabaseUrl?: string,
): NextResponse {
  applySessionCookie(response, payload);
  if (supabaseSession && supabaseUrl) {
    persistSupabaseSessionOnResponse(response, supabaseUrl, supabaseSession);
    response.headers.set(
      "X-Supabase-Auth-Cookies-Set",
      String(response.cookies.getAll().filter((c) => c.name.includes("-auth-token") && c.value).length),
    );
  }
  return response;
}

/** 303 redirect with session cookie — use in Route Handlers only (not page.tsx). */
export function redirectWithAppSession(
  redirectTo: URL,
  payload: AppSessionPayload,
  supabaseSession?: Session | null,
  supabaseUrl?: string,
): NextResponse {
  const response = NextResponse.redirect(redirectTo, 303);
  response.headers.set("Cache-Control", "no-store");
  return attachAppSessionCookies(response, payload, supabaseSession, supabaseUrl);
}

function signingInHtml(target: string, extraScript?: string): string {
  const probe =
    extraScript ??
    `setTimeout(function(){fetch("/api/auth/whoami",{credentials:"include"}).then(function(r){return r.json()}).then(function(d){if(!d.hadCcSessionCookie&&!d.appSession){document.body.insertAdjacentHTML("beforeend",'<p style="color:#b45309;margin-top:1rem">Session cookie was not saved. Try another browser or disable strict blocking for this site.</p>');}}).catch(function(){});},1200);`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta http-equiv="refresh" content="0;url=${target.replace(/"/g, "&quot;")}"/><title>Signing in</title></head><body><p>Signing you in… <a href="${target.replace(/"/g, "&quot;")}">Continue</a></p><script>location.replace(${JSON.stringify(target)});${probe}</script></body></html>`;
}

/** HTML 200 redirect without Set-Cookie (login handoff hop). */
export function htmlRedirectTo(redirectTo: URL): NextResponse {
  const target = redirectTo.toString();
  return new NextResponse(signingInHtml(target, ""), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Auth-Handoff": "1",
    },
  });
}

/**
 * HTML 200 + auto-redirect — some hosts strip Set-Cookie on 303 responses.
 * Use for login form POST (OTP / password).
 */
export function htmlRedirectWithAppSession(
  redirectTo: URL,
  payload: AppSessionPayload,
  supabaseSession?: Session | null,
  supabaseUrl?: string,
): NextResponse {
  const target = redirectTo.toString();
  const html = signingInHtml(target);
  const response = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
  return attachAppSessionCookies(response, payload, supabaseSession, supabaseUrl);
}

export function redirectClearingAppSession(redirectTo: URL): NextResponse {
  const response = NextResponse.redirect(redirectTo, 303);
  response.cookies.set(APP_SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  response.headers.append("Set-Cookie", buildAppSessionClearCookieHeader());
  return response;
}