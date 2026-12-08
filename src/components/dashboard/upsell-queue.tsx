import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type UpsellRow = {
  id: string;
  clientName: string;
  currentPlan: string;
  offer: string;
  revisionsUsed?: string;
  owner?: string;
};

export function UpsellQueue({ rows }: { rows: UpsellRow[] }) {
  return (
    <Card className="border-brand-border shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold text-brand-navy">
          Upsell queue
        </CardTitle>
        <p className="text-xs text-brand-dark/60">Subscribers and approved orders ready for follow-up</p>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0 pb-4">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-y border-brand-border bg-brand-crm text-xs text-brand-dark/65">
            <tr>
              <th className="px-4 py-2 font-medium">Client</th>
              <th className="px-4 py-2 font-medium">Current</th>
              <th className="px-4 py-2 font-medium">Offer</th>
              <th className="px-4 py-2 font-medium">Revisions used</th>
              <th className="px-4 py-2 font-medium">Owner</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-brand-border last:border-0">
                <td className="px-4 py-2.5 font-medium text-brand-navy">{r.clientName}</td>
                <td className="px-4 py-2.5 text-brand-dark/75">{r.currentPlan}</td>
                <td className="px-4 py-2.5 text-brand-dark/75">{r.offer}</td>
                <td className="px-4 py-2.5 text-brand-dark/60">{r.revisionsUsed ?? "—"}</td>
                <td className="px-4 py-2.5 text-brand-dark/60">{r.owner ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="px-4 py-8 text-center text-sm text-brand-dark/50">No upsell opportunities yet.</p>
        )}
      </CardContent>
    </Card>
  );
}