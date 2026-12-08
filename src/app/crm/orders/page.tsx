import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { formatINRFromPaise, relationOne } from "@/lib/utils";

export default async function OrdersPage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, stage, payment_status, due_date, total_paise, clients(business_name)",
    )
    .eq("org_id", profile.orgId)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-brand-navy">Orders</h2>
      <OrdersTable orders={orders} />
    </div>
  );
}

type OrderRow = {
  id: string;
  order_number: string;
  stage: string;
  payment_status: string;
  due_date: string | null;
  total_paise: number;
  clients: { business_name: string } | { business_name: string }[] | null;
};

function OrdersTable({ orders }: { orders: OrderRow[] | null }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-brand-border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-brand-border bg-brand-crm text-brand-dark/70">
          <tr>
            <th className="px-4 py-3 font-medium">Order</th>
            <th className="px-4 py-3 font-medium">Client</th>
            <th className="px-4 py-3 font-medium">Stage</th>
            <th className="px-4 py-3 font-medium">Payment</th>
            <th className="px-4 py-3 font-medium">Due</th>
            <th className="px-4 py-3 font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {(orders ?? []).map((o) => (
            <tr key={o.id} className="border-b border-brand-border last:border-0">
              <td className="px-4 py-3">
                <Link href={`/crm/orders/${o.id}`} className="font-medium text-brand-navy underline">
                  {o.order_number}
                </Link>
              </td>
              <td className="px-4 py-3">{relationOne(o.clients)?.business_name ?? "—"}</td>
              <td className="px-4 py-3">
                <Badge variant="outline" className="capitalize">
                  {o.stage.replace(/_/g, " ")}
                </Badge>
              </td>
              <td className="px-4 py-3 capitalize">{o.payment_status}</td>
              <td className="px-4 py-3">{o.due_date ?? "—"}</td>
              <td className="px-4 py-3">{formatINRFromPaise(o.total_paise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!orders?.length && (
        <p className="p-6 text-sm text-brand-dark/60">No orders yet.</p>
      )}
    </div>
  );
}