import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function ProductionPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: queue } = await supabase
    .from("deliverables")
    .select("id, title, qa_status, orders(order_number, stage)")
    .eq("org_id", profile.orgId)
    .in("qa_status", ["pending", "in_review"])
    .limit(50);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-brand-navy">Production & QA</h2>
      <p className="text-sm text-brand-dark/70">QA queue and capacity metrics.</p>
      <ul className="space-y-2">
        {(queue ?? []).map((d) => (
          <li key={d.id} className="rounded-lg border border-brand-border bg-white p-4 text-sm">
            <span className="font-medium">{d.title}</span> —{" "}
            {(d.orders as { order_number?: string })?.order_number} ({d.qa_status})
          </li>
        ))}
        {!queue?.length && <li className="text-sm text-brand-dark/60">QA queue empty.</li>}
      </ul>
    </div>
  );
}