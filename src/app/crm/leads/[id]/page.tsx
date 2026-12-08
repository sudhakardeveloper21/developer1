import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MarkLeadWonButton } from "./mark-won-button";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .eq("org_id", profile.orgId)
    .single();

  if (!lead) {
    return <p className="text-sm text-brand-dark/70">Lead not found.</p>;
  }

  return (
    <motionlessCards lead={lead} id={id} />
  );
}

function motionlessCards({
  lead,
  id,
}: {
  lead: Record<string, unknown>;
  id: string;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>{String(lead.company_name ?? lead.contact_name ?? "Lead")}</CardTitle>
          <p className="text-sm capitalize text-brand-dark/70">Stage: {String(lead.stage)}</p>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>Email: {String(lead.contact_email ?? "—")}</p>
          <p>Phone: {String(lead.contact_phone ?? "—")}</p>
          <p>Notes: {String(lead.notes ?? "—")}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Actions</CardTitle>
        </CardHeader>
        <CardContent>
          {lead.stage !== "won" && <MarkLeadWonButton leadId={id} />}
        </CardContent>
      </Card>
    </div>
  );
}