import { requireStaff } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { getStaffRoleCatalog } from "@/lib/services/staff-role-catalog";
import { StaffRolesEditor } from "@/components/crm/staff-roles-editor";
import { AddAdminDialog } from "@/components/crm/add-admin-dialog";
import { canAdministerStaffAccounts } from "@/lib/permissions";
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

      {canManage && canAdministerStaffAccounts(profile.role) ? (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-brand-navy">Admins</h3>
            <AddAdminDialog />
          </div>
          <p className="text-sm text-brand-dark/65">
            Super Admins register staff and clients. Access is assigned when each account is created.
          </p>
        </section>
      ) : null}

      {canManage ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-brand-navy">Department roles</h3>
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