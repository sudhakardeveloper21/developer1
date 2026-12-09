import { NextRequest, NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { refreshSession } from "@/lib/supabase/middleware";
import { authDiag } from "@/lib/auth/diagnostics";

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
  return ["/api/webhooks", "/api/cron", "/api/payments", "/api/auth"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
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
    const { response, user, hadAuthCookies } = await refreshSession(request, env, pathname);

    authDiag("middleware.done", {
      pathname,
      isPublic,
      hasUser: Boolean(user),
      hadAuthCookies,
    });

    if (
      !isPublic &&
      (pathname.startsWith("/crm") || pathname.startsWith("/portal")) &&
      !user &&
      !pathname.startsWith("/login")
    ) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    return response;
  } catch (error) {
    authDiag("middleware.error", {
      pathname,
      message: error instanceof Error ? error.message : "unknown",
    });
    if (isPublic) return NextResponse.next();
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};