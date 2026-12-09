import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise } from "@/lib/utils";
import { canAdministerClientAccounts } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { CrmPageHeader } from "@/components/crm/crm-page-header";
import { AddClientDialog } from "@/components/crm/add-client-dialog";

export default async function ClientsPage() {
  const profile = await requireStaff();
  if (!canAdministerClientAccounts(profile.role)) {
    redirect("/crm");
  }
  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("id, business_name, business_category, contact_email, lifetime_value_paise")
    .eq("org_id", profile.orgId)
    .order("business_name");

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Clients"
        subtitle="Register clients by domain (real estate, education, industry, …). They add tasks in the portal; you assign staff on Tasks."
        action={<AddClientDialog />}
      />
      <div className="rounded-lg border border-brand-border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-crm text-left">
            <tr>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Domain</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">LTV</th>
            </tr>
          </thead>
          <tbody>
            {(clients ?? []).map((c) => (
              <tr key={c.id} className="border-t border-brand-border">
                <td className="px-4 py-3 font-medium">{c.business_name}</td>
                <td className="px-4 py-3">{c.business_category ?? "—"}</td>
                <td className="px-4 py-3">{c.contact_email}</td>
                <td className="px-4 py-3">{formatINRFromPaise(c.lifetime_value_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!clients?.length && <p className="p-6 text-brand-dark/60">No clients yet.</p>}
      </div>
    </div>
  );
}