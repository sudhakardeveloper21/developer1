import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise, relationOne } from "@/lib/utils";
import { paymentStatusLabel } from "@/lib/payments/billable";

export default async function PaymentsPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: payments } = await supabase
    .from("payments")
    .select(
      "id, status, payment_mode, total_paise, razorpay_payment_id, paid_at, clients(business_name)",
    )
    .eq("org_id", profile.orgId)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <h2 className="text-xl font-semibold text-brand-navy">
      Payments
      <table className="mt-4 w-full rounded-lg border border-brand-border bg-white text-sm">
        <thead className="bg-brand-crm text-left">
          <tr>
            <th className="px-4 py-3">Client</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Mode</th>
            <th className="px-4 py-3">Total</th>
            <th className="px-4 py-3">Razorpay ID</th>
            <th className="px-4 py-3">Paid at</th>
          </tr>
        </thead>
        <tbody>
          {(payments ?? []).map((p) => (
            <tr key={p.id} className="border-t border-brand-border">
              <td className="px-4 py-3">
                {relationOne(
                  p.clients as
                    | { business_name: string }
                    | { business_name: string }[]
                    | null
                    | undefined,
                )?.business_name}
              </td>
              <td className="px-4 py-3 capitalize">
                {paymentStatusLabel(p.status, p.payment_mode)}
              </td>
              <td className="px-4 py-3 font-mono text-xs">{p.payment_mode ?? "razorpay"}</td>
              <td className="px-4 py-3">{formatINRFromPaise(p.total_paise)}</td>
              <td className="px-4 py-3 font-mono text-xs">{p.razorpay_payment_id ?? "—"}</td>
              <td className="px-4 py-3">{p.paid_at?.slice(0, 10) ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </h2>
  );
}