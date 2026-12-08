import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { dashboardPathForRole } from "@/lib/constants/roles";
import type { AppRole } from "@/lib/constants/roles";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    await supabase.auth.exchangeCodeForSession(code);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .single();
      const role = (profile?.role as AppRole) ?? "client";
      return NextResponse.redirect(`${origin}${dashboardPathForRole(role)}`);
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}