import type { AppRole } from "@/lib/constants/roles";
import { INTERNAL_ROLES, ROLE_LABELS } from "@/lib/constants/roles";
import { HIDDEN_STAFF_APP_ROLES } from "@/lib/permissions";
import { STAFF_DEPARTMENT_OPTIONS } from "@/lib/constants/staff-departments";
import { createAdminClient } from "@/lib/supabase/admin";

export const STAFF_ROLE_CATALOG_KEY = "staff_role_catalog";

export type StaffRoleCatalogEntry = {
  id: string;
  label: string;
  appRole: AppRole;
  description?: string;
};

/** Default labels admins see when assigning staff (maps to permission bundles). */
export const DEFAULT_STAFF_ROLE_CATALOG: StaffRoleCatalogEntry[] = [
  {
    id: "producer",
    label: "Developer / Designer",
    appRole: "producer",
    description: "Production & deliverables",
  },
  {
    id: "sales_executive",
    label: "Digital marketing",
    appRole: "sales_executive",
    description: "Campaigns & lead follow-up",
  },
  { id: "quality_analyst", label: "Quality analyst", appRole: "quality_analyst", description: "QA review" },
];

export function isStaffDepartmentRole(appRole: AppRole): boolean {
  return (
    !isHiddenStaffAppRole(appRole) && appRole !== "super_admin" && appRole !== "client"
  );
}

export function isHiddenStaffAppRole(appRole: AppRole): boolean {
  return HIDDEN_STAFF_APP_ROLES.includes(appRole);
}

export function filterAdminStaffRoleCatalog(entries: StaffRoleCatalogEntry[]): StaffRoleCatalogEntry[] {
  return entries.filter((e) => isStaffDepartmentRole(e.appRole));
}

export function catalogFromDefaults(): StaffRoleCatalogEntry[] {
  return STAFF_DEPARTMENT_OPTIONS.map((d) => ({
    id: d.id,
    label: d.label,
    appRole: d.appRole,
  }));
}

export function fallbackCatalogFromEnum(): StaffRoleCatalogEntry[] {
  return INTERNAL_ROLES.map((appRole) => ({
    id: appRole,
    label: ROLE_LABELS[appRole],
    appRole,
  }));
}

function parseCatalog(value: unknown): StaffRoleCatalogEntry[] | null {
  if (!Array.isArray(value)) return null;
  const out: StaffRoleCatalogEntry[] = [];
  for (const row of value) {
    if (
      row &&
      typeof row === "object" &&
      typeof (row as StaffRoleCatalogEntry).id === "string" &&
      typeof (row as StaffRoleCatalogEntry).label === "string" &&
      typeof (row as StaffRoleCatalogEntry).appRole === "string"
    ) {
      out.push({
        id: (row as StaffRoleCatalogEntry).id,
        label: (row as StaffRoleCatalogEntry).label,
        appRole: (row as StaffRoleCatalogEntry).appRole as AppRole,
        description: (row as StaffRoleCatalogEntry).description,
      });
    }
  }
  return out.length ? out : null;
}

export async function getStaffRoleCatalog(orgId: string): Promise<StaffRoleCatalogEntry[]> {
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return filterAdminStaffRoleCatalog(catalogFromDefaults());
  }
  const { data } = await admin
    .from("app_settings")
    .select("value")
    .eq("org_id", orgId)
    .eq("key", STAFF_ROLE_CATALOG_KEY)
    .maybeSingle();

  const parsed = parseCatalog(data?.value);
  const base = parsed ?? catalogFromDefaults();
  return filterAdminStaffRoleCatalog(base);
}

export async function saveStaffRoleCatalog(orgId: string, roles: StaffRoleCatalogEntry[]) {
  const admin = createAdminClient();
  const { error } = await admin.from("app_settings").upsert(
    {
      org_id: orgId,
      key: STAFF_ROLE_CATALOG_KEY,
      value: roles,
    },
    { onConflict: "org_id,key" },
  );
  if (error) throw new Error(error.message);
}

export function resolveCatalogRole(
  catalog: StaffRoleCatalogEntry[],
  roleId: string,
): { appRole: AppRole; label: string } | null {
  const hit = catalog.find((r) => r.id === roleId);
  if (hit) return { appRole: hit.appRole, label: hit.label };
  const asApp = catalog.find((r) => r.appRole === roleId);
  if (asApp) return { appRole: asApp.appRole, label: asApp.label };
  if (INTERNAL_ROLES.includes(roleId as AppRole)) {
    return { appRole: roleId as AppRole, label: ROLE_LABELS[roleId as AppRole] };
  }
  return null;
}