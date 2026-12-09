import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthFailure, requireStaffForApi } from "@/lib/auth/api-session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getStaffRoleCatalog,
  isHiddenStaffAppRole,
  isStaffDepartmentRole,
  resolveCatalogRole,
} from "@/lib/services/staff-role-catalog";
import { canAdministerStaffAccounts } from "@/lib/permissions";

const schema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(120),
  roleId: z.string().min(1),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const auth = await requireStaffForApi();
  if (isApiAuthFailure(auth)) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const profile = auth;
  if (!canAdministerStaffAccounts(profile.role)) {
    return NextResponse.json({ error: "Only Super Admin can create staff accounts" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const catalog = await getStaffRoleCatalog(profile.orgId);
  const resolved = resolveCatalogRole(catalog, parsed.data.roleId);
  if (!resolved) {
    return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  }

  if (!isStaffDepartmentRole(resolved.appRole)) {
    return NextResponse.json(
      { error: "Use Settings → Add admin for admin accounts" },
      { status: 400 },
    );
  }

  if (resolved.appRole === "client") {
    return NextResponse.json({ error: "Use Register client for client accounts" }, { status: 400 });
  }
  if (isHiddenStaffAppRole(resolved.appRole)) {
    return NextResponse.json({ error: "Manager roles are disabled" }, { status: 400 });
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
      role: resolved.appRole,
      is_active: true,
    },
    { onConflict: "id" },
  );

  if (userErr) {
    return NextResponse.json({ error: userErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, userId, role: resolved.appRole, roleLabel: resolved.label });
}