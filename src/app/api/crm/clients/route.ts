import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthFailure, requireStaffForApi } from "@/lib/auth/api-session";
import { canAdministerClientAccounts } from "@/lib/permissions";
import { isClientDomain } from "@/lib/constants/client-domains";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(120),
  businessName: z.string().min(1).max(160),
  domain: z.string().min(1).max(80),
  phone: z.string().max(20).optional(),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const auth = await requireStaffForApi();
  if (isApiAuthFailure(auth)) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const profile = auth;
  if (!canAdministerClientAccounts(profile.role)) {
    return NextResponse.json({ error: "Only Super Admin can create client accounts" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  if (!isClientDomain(parsed.data.domain)) {
    return NextResponse.json({ error: "Invalid client domain" }, { status: 400 });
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
      phone: parsed.data.phone?.trim() || null,
      role: "client",
      is_active: true,
    },
    { onConflict: "id" },
  );
  if (userErr) {
    return NextResponse.json({ error: userErr.message }, { status: 500 });
  }

  const { data: clientRow } = await admin
    .from("clients")
    .select("id")
    .eq("org_id", profile.orgId)
    .or(`user_id.eq.${userId},contact_email.eq.${email}`)
    .maybeSingle();

  if (!clientRow) {
    const { error: clientErr } = await admin.from("clients").insert({
      org_id: profile.orgId,
      user_id: userId,
      business_name: parsed.data.businessName.trim(),
      business_category: parsed.data.domain,
      contact_name: parsed.data.fullName.trim(),
      contact_email: email,
      contact_phone: parsed.data.phone?.trim() || null,
    });
    if (clientErr) {
      return NextResponse.json({ error: clientErr.message }, { status: 500 });
    }
  } else {
    const { error: linkErr } = await admin
      .from("clients")
      .update({
        user_id: userId,
        business_name: parsed.data.businessName.trim(),
        business_category: parsed.data.domain,
        contact_name: parsed.data.fullName.trim(),
        contact_email: email,
        contact_phone: parsed.data.phone?.trim() || null,
      })
      .eq("id", clientRow.id);
    if (linkErr) {
      return NextResponse.json({ error: linkErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, userId });
}