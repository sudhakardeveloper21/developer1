import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthFailure, requireStaffForApi } from "@/lib/auth/api-session";
import { canAdministerStaffAccounts } from "@/lib/permissions";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(120),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const auth = await requireStaffForApi();
  if (isApiAuthFailure(auth)) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const profile = auth;
  if (!canAdministerStaffAccounts(profile.role)) {
    return NextResponse.json({ error: "Only Super Admin can add admins" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const admin = createAdminClient();
  const email = parsed.data.email.trim().toLowerCase();

  const { data: listed } = await admin.auth.admin.listUsers({ perPage: 200 });
  const existing = listed?.users?.find((u) => u.email?.toLowerCase() === email);

  let userId = existing?.id;
  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      password: parsed.data.password,
      email_confirm: true,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  } else {
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
    });
    if (error || !created.user) {
      return NextResponse.json({ error: error?.message ?? "Auth create failed" }, { status: 500 });
    }
    userId = created.user.id;
  }

  const { error: userErr } = await admin.from("users").upsert(
    {
      id: userId,
      org_id: profile.orgId,
      email,
      full_name: parsed.data.fullName.trim(),
      role: "super_admin",
      is_active: true,
    },
    { onConflict: "id" },
  );

  if (userErr) {
    return NextResponse.json({ error: userErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, userId });
}