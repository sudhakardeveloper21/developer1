import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise, relationOne } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export default async function PackagesPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: packages } = await supabase
    .from("packages")
    .select("code, name, regular_price_paise, is_purchasable, is_active, service_categories(name)")
    .eq("org_id", profile.orgId)
    .order("sort_order");

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-brand-navy">Packages</h2>
      <table className="w-full rounded-lg border border-brand-border bg-white text-sm">
        <thead className="bg-brand-crm text-left">
          <tr>
            <th className="px-4 py-3">Code</th>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Price (ex GST)</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {(packages ?? []).map((p) => (
            <tr key={p.code} className="border-t border-brand-border">
              <td className="px-4 py-3 font-mono text-xs">{p.code}</td>
              <td className="px-4 py-3">{p.name}</td>
              <td className="px-4 py-3">
                {relationOne(
                  p.service_categories as
                    | { name: string }
                    | { name: string }[]
                    | null
                    | undefined,
                )?.name}
              </td>
              <td className="px-4 py-3">{formatINRFromPaise(p.regular_price_paise)}</td>
              <td className="px-4 py-3">
                {!p.is_active && <Badge variant="outline">Inactive</Badge>}
                {!p.is_purchasable && <Badge variant="secondary">Not purchasable</Badge>}
                {p.is_active && p.is_purchasable && <Badge>Live</Badge>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}