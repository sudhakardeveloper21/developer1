import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AUTH_USER_ID_COOKIE } from "@/lib/auth/middleware-user";

export async function GET(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL("/login", request.url));
  res.cookies.delete(AUTH_USER_ID_COOKIE);
  return res;
}