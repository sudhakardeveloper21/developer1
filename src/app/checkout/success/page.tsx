import Link from "next/link";
import { PublicNav } from "@/components/layout/public-nav";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise } from "@/lib/utils";
import { getPublicPaymentMode } from "@/lib/payment-mode";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: orderId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let orderNumber: string | null = null;
  let totalPaise: number | null = null;
  let paymentStatus: string | null = null;

  if (orderId && user) {
    const { data: client } = await supabase
      .from("clients")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (client) {
      const { data: order } = await supabase
        .from("orders")
        .select("order_number, total_paise, payment_status, payment_mode")
        .eq("id", orderId)
        .eq("client_id", client.id)
        .maybeSingle();
      orderNumber = order?.order_number ?? null;
      totalPaise = order?.total_paise ?? null;
      paymentStatus = order?.payment_status ?? null;
    }
  }

  const isDemo = getPublicPaymentMode() === "demo" || paymentStatus === "simulated";

  return (
    <div className="min-h-screen bg-brand-cream">
      <PublicNav variant="cream" />
      <div className="mx-auto max-w-lg px-4 py-16 text-center md:px-6">
        <h1 className="text-2xl font-bold text-brand-navy">Order received</h1>
        {orderNumber ? (
          <p className="mt-2 text-sm text-brand-dark/75">
            Reference <span className="font-mono font-medium">{orderNumber}</span>
          </p>
        ) : null}
        {isDemo ? (
          <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Demo mode: no payment was collected. This order enters the production workflow for
            testing only and is excluded from revenue and GST reporting.
          </p>
        ) : (
          <p className="mt-6 text-sm text-brand-dark/75">Thank you for your payment.</p>
        )}
        {totalPaise != null && isDemo ? (
          <p className="mt-3 text-sm text-brand-dark/65">
            Quoted total (not charged): {formatINRFromPaise(totalPaise)} incl. GST
          </p>
        ) : null}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {orderId ? (
            <Button asChild>
              <Link href={`/portal/orders/${orderId}`}>Continue to brief</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/portal/orders">My orders</Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href="/">Back to storefront</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}