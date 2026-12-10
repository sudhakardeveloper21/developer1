import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthApiClient } from "@/lib/supabase/auth-api";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email(),
});

/** Send sign-in OTP (no cookies). */
export async function POST(request: NextRequest) {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    return NextResponse.json({ error: "configuration" }, { status: 503 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  const supabase = createAuthApiClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email.trim().toLowerCase(),
    options: { shouldCreateUser: false },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}