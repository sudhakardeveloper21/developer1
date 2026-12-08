import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const STAGES = [
  "new",
  "contacted",
  "replied",
  "call_booked",
  "price_sent",
  "won",
  "not_now",
] as const;

export default async function LeadsPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: leads } = await supabase
    .from("leads")
    .select("id, stage, contact_name, company_name, follow_up_date, estimated_value_paise")
    .eq("org_id", profile.orgId)
    .order("updated_at", { ascending: false })
    .limit(200);

  const byStage = STAGES.map((stage) => ({
    stage,
    items: (leads ?? []).filter((l) => l.stage === stage),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-brand-navy">Leads</h2>
        <Button variant="outline" disabled>
          Import CSV (configure)
        </Button>
      </div>
      <div className="grid gap-4 overflow-x-auto md:grid-cols-4 lg:grid-cols-7">
        {byStage.map((col) => (
          <Card key={col.stage} className="min-w-[200px]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm capitalize">{col.stage.replace("_", " ")}</CardTitle>
              <Badge variant="secondary">{col.items.length}</Badge>
            </CardHeader>
            <CardContent className="space-y-2">
              {col.items.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/crm/leads/${lead.id}`}
                  className="block rounded-md border border-brand-border p-2 text-sm hover:bg-brand-crm"
                >
                  <p className="font-medium">{lead.company_name ?? lead.contact_name ?? "Lead"}</p>
                  {lead.follow_up_date && (
                    <p className="text-xs text-brand-dark/60">Follow-up {lead.follow_up_date}</p>
                  )}
                </Link>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}