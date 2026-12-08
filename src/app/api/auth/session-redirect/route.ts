import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfile } from "@/lib/auth/session";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";

/** Returns the server-trusted post-login path after OTP verification (session must exist). */
export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get("next") ?? undefined;
  const profile = await getSessionProfile();

  if (!profile) {
    return NextResponse.json(
      { error: "missing_profile", message: "Complete your profile or contact support." },
      { status: 403 },
    );
  }

  return NextResponse.json({
    path: safeRedirectPathAfterLogin(next, profile.role),
  });
}