import { NextResponse, type NextRequest } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { getAppUrl } from "@/lib/env";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/login", getAppUrl()));
  const supabase = createRouteHandlerClient(request, res);
  await supabase.auth.signOut();
  return res;
}