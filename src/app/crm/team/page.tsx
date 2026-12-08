import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABELS } from "@/lib/constants/roles";
import type { AppRole } from "@/lib/constants/roles";

export default async function TeamPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: team } = await supabase
    .from("users")
    .select("email, full_name, role, is_active")
    .eq("org_id", profile.orgId)
    .neq("role", "client")
    .order("full_name");

  return (
    <h2 className="text-xl font-semibold text-brand-navy">
      Team
      <table className="mt-4 w-full rounded-lg border border-brand-border bg-white text-sm">
        <thead className="bg-brand-crm text-left">
          <tr>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Active</th>
          </tr>
        </thead>
        <tbody>
          {(team ?? []).map((u) => (
            <tr key={u.email} className="border-t border-brand-border">
              <td className="px-4 py-3">{u.full_name ?? "—"}</td>
              <td className="px-4 py-3">{u.email}</td>
              <td className="px-4 py-3">{ROLE_LABELS[u.role as AppRole]}</td>
              <td className="px-4 py-3">{u.is_active ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </h2>
  );
}