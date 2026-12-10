import { NextResponse } from "next/server";
import { cookieOptions } from "@/lib/auth/app-session-core";

export const dynamic = "force-dynamic";

/** Diagnostic: confirms whether /auth/* routes persist Set-Cookie. */
export async function GET() {
  const secure = cookieOptions().secure;
  const response = NextResponse.json({
    ok: true,
    probe: "cc_page_cookie_probe",
    secureFlag: secure,
    message: "If cc_page_cookie_probe appears in Cookies, /auth Set-Cookie works.",
  });
  response.cookies.set("cc_page_cookie_probe", "1", {
    path: "/",
    httpOnly: true,
    secure,
    sameSite: "lax",
    maxAge: 300,
  });
  return response;
}