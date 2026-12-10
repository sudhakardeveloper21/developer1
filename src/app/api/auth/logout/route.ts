import { type NextRequest } from "next/server";
import { authAbsoluteUrl, resolveAppUrlForAuth } from "@/lib/env";
import { redirectClearingAppSession } from "@/lib/auth/app-session-redirect";
import { readAppSessionFromCookies } from "@/lib/auth/app-session";
import { revokeServerAppSession } from "@/lib/auth/app-session-store";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const appSession = readAppSessionFromCookies(request.cookies);
  if (appSession?.v === 3) {
    await revokeServerAppSession(appSession.sid);
  }
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);
  return redirectClearingAppSession(authAbsoluteUrl(appBase, "/login"));
}