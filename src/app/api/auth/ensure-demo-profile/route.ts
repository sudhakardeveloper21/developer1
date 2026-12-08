import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureDemoPortalProfile } from "@/lib/auth/ensure-demo-portal-profile";

/** Called after demo portal sign-in to create public.users + clients if missing. */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const linked = await ensureDemoPortalProfile(user.id, user.email);
  if (!linked) {
    return NextResponse.json(
      {
        error: "setup_failed",
        message:
          "Demo profile could not be created automatically. Run supabase/sql/DEMO_PORTAL_FIX.sql in the Supabase SQL Editor.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true });
}