import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions } from "@/lib/auth/app-session-core";

export const dynamic = "force-dynamic";

/** Diagnostic: confirms whether this host persists Set-Cookie on /api routes. */
export async function GET(request: NextRequest) {
  const secure = cookieOptions().secure;
  const response = NextResponse.json({
    ok: true,
    probe: "cc_cookie_probe",
    secureFlag: secure,
    message: "If cc_cookie_probe appears in Application → Cookies, /api Set-Cookie works.",
  });
  response.cookies.set("cc_cookie_probe", "1", {
    path: "/",
    httpOnly: true,
    secure,
    sameSite: "lax",
    maxAge: 300,
  });
  return response;
}