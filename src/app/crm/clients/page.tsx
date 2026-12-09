import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canAdministerClientAccounts } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { CrmPageHeader } from "@/components/crm/crm-page-header";
import { AddClientDialog } from "@/components/crm/add-client-dialog";
import { RegisterClientForm } from "@/components/crm/register-client-form";

export default async function ClientsPage() {
  const profile = await requireStaff();
  if (!canAdministerClientAccounts(profile.role)) {
    redirect("/crm");
  }
  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("id, business_name, business_category, contact_name, contact_email")
    .eq("org_id", profile.orgId)
    .order("business_name");

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Clients"
        subtitle="Register clients by domain (real estate, education, industry, …). They add tasks in the portal; you assign staff on Tasks."
        action={<AddClientDialog />}
      />
      <section className="rounded-lg border border-brand-border bg-white p-4">
        <h3 className="text-sm font-semibold text-brand-navy">Register client</h3>
        <p className="mt-1 text-xs text-brand-dark/60">Choose a domain (real estate, education, industry, …).</p>
        <div className="mt-4">
          <RegisterClientForm />
        </div>
      </section>
      <div className="rounded-lg border border-brand-border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-crm text-left">
            <tr>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Domain</th>
              <th className="px-4 py-3">Contact</th>
            </tr>
          </thead>
          <tbody>
            {(clients ?? []).map((c) => (
              <tr key={c.id} className="border-t border-brand-border">
                <td className="px-4 py-3 font-medium">{c.business_name}</td>
                <td className="px-4 py-3">{c.business_category ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className="block">{c.contact_name ?? "—"}</span>
                  <span className="text-brand-dark/55">{c.contact_email}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!clients?.length && <p className="p-6 text-brand-dark/60">No clients yet.</p>}
      </div>
    </div>
  );
}