import { NextRequest, NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { updateSession } from "@/lib/supabase/middleware";
import { AUTH_USER_ID_COOKIE, isTrustedUserId } from "@/lib/auth/middleware-user";

const PUBLIC_API_PREFIXES = ["/api/webhooks", "/api/cron", "/api/payments", "/api/auth"];

const PROTECTED_PAGE_PREFIXES = ["/crm", "/portal"];

function isPublicPage(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/login" || pathname.startsWith("/login/")) return true;
  if (pathname === "/checkout" || pathname.startsWith("/checkout/")) return true;
  if (pathname === "/checkout/success" || pathname.startsWith("/checkout/success/")) return true;
  if (pathname === "/auth/callback" || pathname.startsWith("/auth/callback/")) return true;
  if (pathname === "/auth/update-password" || pathname.startsWith("/auth/update-password/")) return true;
  return false;
}

function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isProtectedPage(pathname: string): boolean {
  return PROTECTED_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function mergeSessionCookies(target: NextResponse, sessionResponse: NextResponse): NextResponse {
  sessionResponse.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  return target;
}

function configurationResponse(
  request: NextRequest,
  pathname: string,
  sessionResponse?: NextResponse,
): NextResponse {
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Service configuration incomplete. Contact support." },
      { status: 503 },
    );
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("error", "configuration");
  const redirect = NextResponse.redirect(url);
  return sessionResponse ? mergeSessionCookies(redirect, sessionResponse) : redirect;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = isPublicPage(pathname) || isPublicApi(pathname);

  const env = getSupabasePublicEnv();
  if (!env.ok) {
    if (isPublic) return NextResponse.next();
    return configurationResponse(request, pathname);
  }

  try {
    const { response, user } = await updateSession(request, env, pathname);

    if (isPublic) return response;

    if (!user) {
      if (pathname.startsWith("/api/")) {
        return response;
      }
      const trustedCookie = request.cookies.get(AUTH_USER_ID_COOKIE)?.value;
      const allowTrusted = isTrustedUserId(trustedCookie);
      if (isProtectedPage(pathname) && !allowTrusted) {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.searchParams.set("next", pathname);
        const loginRedirect = NextResponse.redirect(url);
        mergeSessionCookies(loginRedirect, response);
        return loginRedirect;
      }
    }

    return response;
  } catch (error) {
    console.error("[middleware] session update failed", error);
    if (isPublic) return NextResponse.next();
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }
    if (isProtectedPage(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("error", "auth");
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};