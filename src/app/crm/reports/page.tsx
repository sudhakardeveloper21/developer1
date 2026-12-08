import { requireStaff } from "@/lib/auth/session";

export default async function ReportsPage() {
  await requireStaff();
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold text-brand-navy">Reports</h2>
      <p className="text-sm text-brand-dark/70">
        Revenue, sales, subscriptions, production and credit reports pull from live data once
        Supabase is connected. Export CSV from Payments in the interim.
      </p>
    </div>
  );
}