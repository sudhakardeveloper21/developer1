import { type NextRequest, NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { updateSession } from "@/lib/supabase/middleware";

const PUBLIC_API_PREFIXES = ["/api/webhooks", "/api/cron", "/api/payments", "/api/auth"];

const PROTECTED_PAGE_PREFIXES = ["/crm", "/portal"];

function isPublicPage(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/login" || pathname.startsWith("/login/")) return true;
  if (pathname === "/checkout" || pathname.startsWith("/checkout/")) return true;
  if (pathname === "/auth/callback" || pathname.startsWith("/auth/callback/")) return true;
  return false;
}

function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isProtectedPage(pathname: string): boolean {
  return PROTECTED_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function configurationResponse(request: NextRequest, pathname: string): NextResponse {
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = isPublicPage(pathname) || isPublicApi(pathname);

  const env = getSupabasePublicEnv();
  if (!env.ok) {
    if (isPublic) return NextResponse.next();
    return configurationResponse(request, pathname);
  }

  try {
    const { response, user } = await updateSession(request, env);

    if (isPublic) return response;

    if (!user) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      if (isProtectedPage(pathname)) {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.searchParams.set("next", pathname);
        return NextResponse.redirect(url);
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