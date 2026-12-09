import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";

export async function GET(request: Request) {
  const res = NextResponse.redirect(new URL("/login", request.url));
  const supabase = await createRouteHandlerClient(res);
  await supabase.auth.signOut();
  return res;
}