import { requireStaff } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";

export default async function SettingsPage() {
  const profile = await requireStaff();
  const canManage = hasPermission(profile.role, "org.manage");

  return (
    <Buttonless canManage={canManage} />
  );
}

function Buttonless({ canManage }: { canManage: boolean }) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold text-brand-navy">Settings</h2>
      {canManage ? (
        <p className="text-sm text-brand-dark/70">
          Organization, GST, working calendar, integrations, roles and audit logs.
        </p>
      ) : (
        <p className="text-sm text-brand-dark/70">Contact a Super Admin to change settings.</p>
      )}
    </div>
  );
}