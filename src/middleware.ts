import { NextRequest, NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { updateSession } from "@/lib/supabase/middleware";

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
  sessionResponse.cookies.getAll().forEach(({ name, value }) => {
    target.cookies.set(name, value);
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
    const headers = new Headers(request.headers);
    headers.set("x-pathname", pathname);
    const sessionRequest = new NextRequest(request, { headers });

    const { response, user } = await updateSession(sessionRequest, env);

    if (isPublic) return response;

    if (!user) {
      if (pathname.startsWith("/api/")) {
        return response;
      }
      if (isProtectedPage(pathname)) {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.searchParams.set("next", pathname);
        return mergeSessionCookies(NextResponse.redirect(url), response);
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