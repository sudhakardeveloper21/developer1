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
import { RegisterStaffForm } from "@/components/crm/register-staff-form";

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

  const visibleTeam = (team ?? []).filter(
    (u) =>
      !isHiddenStaffAppRole(u.role as AppRole) &&
      u.role !== "super_admin" &&
      u.role !== "client",
  );

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Staff"
        subtitle="Pick a department from the dropdown when registering. Assign staff to client tasks on Tasks."
        action={<AddStaffDialog roleOptions={catalog} />}
      />
      <section className="rounded-lg border border-brand-border bg-white p-4">
        <h3 className="text-sm font-semibold text-brand-navy">Register staff</h3>
        <p className="mt-1 text-xs text-brand-dark/60">Department sets what they can access in CRM.</p>
        <div className="mt-4">
          <RegisterStaffForm roleOptions={catalog} />
        </div>
      </section>
      <div className="rounded-lg border border-brand-border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-crm text-left">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Department</th>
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