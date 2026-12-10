import { NextResponse } from "next/server";
import {
  buildAppSessionClearCookieHeader,
  buildAppSessionSetCookieHeader,
  type AppSessionPayload,
} from "@/lib/auth/app-session";

export function redirectWithAppSession(redirectTo: URL, payload: AppSessionPayload): NextResponse {
  const headers = new Headers();
  headers.set("Location", redirectTo.toString());
  headers.set("Cache-Control", "no-store");
  headers.set("X-Auth-Cookies-Set", "1");
  headers.set("X-Session-Mode", payload.v === 3 ? "cc_session_v3" : "cc_session");
  headers.append("Set-Cookie", buildAppSessionSetCookieHeader(payload));
  return new NextResponse(null, { status: 303, headers });
}

export function redirectClearingAppSession(redirectTo: URL): NextResponse {
  const headers = new Headers();
  headers.set("Location", redirectTo.toString());
  headers.append("Set-Cookie", buildAppSessionClearCookieHeader());
  return new NextResponse(null, { status: 303, headers });
}