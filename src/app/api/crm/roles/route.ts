import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthFailure, requireStaffForApi } from "@/lib/auth/api-session";
import { hasPermission } from "@/lib/permissions";
import {
  filterAdminStaffRoleCatalog,
  getStaffRoleCatalog,
  isHiddenStaffAppRole,
  saveStaffRoleCatalog,
  type StaffRoleCatalogEntry,
} from "@/lib/services/staff-role-catalog";
import { INTERNAL_ROLES } from "@/lib/constants/roles";
import type { AppRole } from "@/lib/constants/roles";

const entrySchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(80),
  appRole: z.enum([
    "super_admin",
    "studio_manager",
    "sales_executive",
    "account_manager",
    "producer",
    "quality_analyst",
  ]),
  description: z.string().max(200).optional(),
});

const putSchema = z.object({
  roles: z.array(entrySchema).min(1).max(40),
});

export async function GET() {
  const auth = await requireStaffForApi();
  if (isApiAuthFailure(auth)) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const profile = auth;
  if (
    !hasPermission(profile.role, "org.manage") &&
    !hasPermission(profile.role, "team.manage") &&
    !hasPermission(profile.role, "*")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const roles = await getStaffRoleCatalog(profile.orgId);
  return NextResponse.json({ roles });
}

export async function PUT(request: Request) {
  const auth = await requireStaffForApi();
  if (isApiAuthFailure(auth)) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const profile = auth;
  if (!hasPermission(profile.role, "org.manage") && !hasPermission(profile.role, "*")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = putSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid roles payload" }, { status: 400 });
  }

  const ids = new Set<string>();
  for (const r of parsed.data.roles) {
    if (ids.has(r.id)) {
      return NextResponse.json({ error: "Duplicate role ids" }, { status: 400 });
    }
    ids.add(r.id);
    if (!INTERNAL_ROLES.includes(r.appRole as AppRole)) {
      return NextResponse.json({ error: "Invalid permission bundle" }, { status: 400 });
    }
  }

  for (const r of parsed.data.roles) {
    if (isHiddenStaffAppRole(r.appRole as AppRole) || r.appRole === "super_admin") {
      return NextResponse.json({ error: "Use Add admin for admin access" }, { status: 400 });
    }
  }

  const cleaned = filterAdminStaffRoleCatalog(parsed.data.roles as StaffRoleCatalogEntry[]);
  await saveStaffRoleCatalog(profile.orgId, cleaned);
  const roles = await getStaffRoleCatalog(profile.orgId);
  return NextResponse.json({ ok: true, roles });
}