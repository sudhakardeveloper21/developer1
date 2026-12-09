import { requireStaff } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { getStaffRoleCatalog } from "@/lib/services/staff-role-catalog";
import { StaffRolesEditor } from "@/components/crm/staff-roles-editor";
import { CrmPageHeader } from "@/components/crm/crm-page-header";

export default async function SettingsPage() {
  const profile = await requireStaff();
  const canManage = hasPermission(profile.role, "org.manage") || hasPermission(profile.role, "*");
  const roleCatalog = canManage ? await getStaffRoleCatalog(profile.orgId) : [];

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="Settings"
        subtitle={
          canManage
            ? "Organization options, staff role labels, and integrations."
            : "Contact a Super Admin to change organization settings."
        }
      />

      {canManage ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-brand-navy">Staff roles</h3>
          <StaffRolesEditor initialRoles={roleCatalog} />
        </section>
      ) : null}

      {canManage ? (
        <p className="text-sm text-brand-dark/60">
          GST, working calendar, and audit logs will stay on this page in a later phase.
        </p>
      ) : null}
    </div>
  );
}