import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/constants/roles";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      const params = new URLSearchParams({ error: "auth" });
      return NextResponse.redirect(`${origin}/login?${params.toString()}`);
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("users")
        .select("role, is_active")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile) {
        const params = new URLSearchParams({ error: "profile_missing" });
        return NextResponse.redirect(`${origin}/login?${params.toString()}`);
      }
      if (!profile.is_active) {
        const params = new URLSearchParams({ error: "profile_inactive" });
        return NextResponse.redirect(`${origin}/login?${params.toString()}`);
      }

      const role = profile.role as AppRole;
      return NextResponse.redirect(`${origin}${safeRedirectPathAfterLogin(next, role)}`);
    }
  }

  return NextResponse.redirect(`${origin}/login`);
}