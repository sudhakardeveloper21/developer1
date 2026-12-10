import { NextRequest, NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { updateSession } from "@/lib/supabase/update-session";
import { hasAppSessionCookie } from "@/lib/auth/app-session-cookie";

function isPublicPage(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/login" || pathname.startsWith("/login/")) return true;
  if (pathname === "/access-denied") return true;
  if (pathname === "/auth/account-issue" || pathname.startsWith("/auth/")) return true;
  if (pathname === "/checkout" || pathname.startsWith("/checkout/")) return true;
  if (pathname === "/checkout/success" || pathname.startsWith("/checkout/success/")) return true;
  return false;
}

function isPublicApi(pathname: string): boolean {
  return ["/api/webhooks", "/api/cron", "/api/payments", "/api/auth"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

const AUTH_COOKIE_HANDOFF = new Set([
  "/api/auth/complete-sign-in",
  "/api/auth/sign-in",
  "/api/auth/session-redirect",
  "/api/auth/whoami",
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (AUTH_COOKIE_HANDOFF.has(pathname)) {
    return NextResponse.next();
  }

  if (hasAppSessionCookie(request.cookies)) {
    return NextResponse.next();
  }

  const isPublic = isPublicPage(pathname) || isPublicApi(pathname);
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    if (isPublic) return NextResponse.next();
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Service configuration incomplete. Contact support." },
        { status: 503 },
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("error", "configuration");
    return NextResponse.redirect(url);
  }

  try {
    return await updateSession(request, env);
  } catch {
    if (isPublic) return NextResponse.next();
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};