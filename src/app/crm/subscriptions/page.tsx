import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise } from "@/lib/utils";

export default async function SubscriptionsPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: subs } = await supabase
    .from("subscriptions")
    .select("status, monthly_price_paise, renewal_date, clients(business_name), packages(name)")
    .eq("org_id", profile.orgId)
    .order("renewal_date");

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-brand-navy">Subscriptions</h2>
      <p className="text-sm text-brand-dark/70">
        Monthly billing, renewal dates and content calendar workflows — aligned with the CRM
        Subscriptions tab in the design reference.
      </p>
      <div className="overflow-x-auto rounded-lg border border-brand-border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-crm text-left text-xs text-brand-dark/65">
            <tr>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">MRR (ex GST)</th>
              <th className="px-4 py-3">Renewal</th>
            </tr>
          </thead>
          <tbody>
            {(subs ?? []).map((s, i) => (
              <tr key={i} className="border-t border-brand-border">
                <td className="px-4 py-3 font-medium">
                  {(s.clients as { business_name?: string })?.business_name}
                </td>
                <td className="px-4 py-3">{(s.packages as { name?: string })?.name}</td>
                <td className="px-4 py-3 capitalize">{s.status}</td>
                <td className="px-4 py-3">{formatINRFromPaise(s.monthly_price_paise)}</td>
                <td className="px-4 py-3">{s.renewal_date ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!subs?.length && (
          <p className="p-8 text-center text-sm text-brand-dark/50">No active subscriptions yet.</p>
        )}
      </div>
    </div>
  );
}