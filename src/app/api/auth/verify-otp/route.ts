import { NextResponse } from "next/server";

/** Login verifies OTP in the browser; this route only redirects stray visits. */
export async function GET(request: Request) {
  return NextResponse.redirect(new URL("/login?error=otp_invalid", request.url));
}

export async function POST(request: Request) {
  return NextResponse.redirect(new URL("/login", request.url));
}