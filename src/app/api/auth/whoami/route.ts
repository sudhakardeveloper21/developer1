import { NextResponse, type NextRequest } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { lookupSessionProfile } from "@/lib/auth/session";

/** Lightweight session probe (no secrets). */
export async function GET(request: NextRequest) {
  const response = NextResponse.json({ ok: true });
  const supabase = createRouteHandlerClient(request, response);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = await lookupSessionProfile();
  const authCookieCount = request.cookies.getAll().filter((c) => c.name.includes("-auth-token")).length;

  return NextResponse.json({
    routeGetUser: Boolean(user?.id),
    profileStatus: profile.status,
    authCookieCount,
    host: request.nextUrl.host,
    note:
      authCookieCount === 0
        ? "No auth cookies on this request — open after OTP login while on /crm, not from /login."
        : undefined,
  });
}