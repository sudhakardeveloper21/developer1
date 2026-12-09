import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canAdministerStaffAccounts } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { getStaffRoleCatalog } from "@/lib/services/staff-role-catalog";
import { ROLE_LABELS } from "@/lib/constants/roles";
import type { AppRole } from "@/lib/constants/roles";
import { isHiddenStaffAppRole } from "@/lib/services/staff-role-catalog";
import { CrmPageHeader } from "@/components/crm/crm-page-header";
import { AddStaffDialog } from "@/components/crm/add-staff-dialog";

function roleLabelForUser(
  catalog: Awaited<ReturnType<typeof getStaffRoleCatalog>>,
  appRole: string,
) {
  const match = catalog.find((c) => c.appRole === appRole);
  if (match) return match.label;
  if (appRole in ROLE_LABELS) return ROLE_LABELS[appRole as AppRole];
  return appRole;
}

export default async function StaffPage() {
  const profile = await requireStaff();
  if (!canAdministerStaffAccounts(profile.role)) {
    redirect("/crm");
  }
  const supabase = await createClient();
  const catalog = await getStaffRoleCatalog(profile.orgId);

  const { data: team } = await supabase
    .from("users")
    .select("id, email, full_name, role, is_active")
    .eq("org_id", profile.orgId)
    .neq("role", "client")
    .order("full_name");

  const canAssignSuperAdmin = profile.role === "super_admin";
  const visibleTeam = (team ?? []).filter((u) => !isHiddenStaffAppRole(u.role as AppRole));

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Staff"
        subtitle="Register employees with a role. After clients add tasks in the portal, assign staff on each task."
        action={<AddStaffDialog roleOptions={catalog} canAssignSuperAdmin={canAssignSuperAdmin} />}
      />
      <div className="rounded-lg border border-brand-border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-crm text-left">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Active</th>
            </tr>
          </thead>
          <tbody>
            {visibleTeam.map((u) => (
              <tr key={u.id} className="border-t border-brand-border">
                <td className="px-4 py-3">{u.full_name ?? "—"}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{roleLabelForUser(catalog, u.role)}</td>
                <td className="px-4 py-3">{u.is_active ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visibleTeam.length && (
          <p className="p-6 text-brand-dark/60">No staff yet. Use Register staff to onboard.</p>
        )}
      </div>
    </div>
  );
}