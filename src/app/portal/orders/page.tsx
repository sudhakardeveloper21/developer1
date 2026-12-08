import Link from "next/link";
import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { OrderStageTracker } from "@/components/orders/order-stage-tracker";
import { UpgradeCard } from "@/components/portal/upgrade-card";
import { PortalSubNav } from "@/components/layout/portal-chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function PortalOrdersPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, business_name")
    .eq("user_id", profile.id)
    .single();

  const { data: orders } = client
    ? await supabase
        .from("orders")
        .select(
          "id, order_number, stage, payment_status, due_date, created_at, revisions_used, order_snapshots(package_name, revision_limit)",
        )
        .eq("client_id", client.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const primary = orders?.[0];

  return (
    <div>
      <PortalSubNav active="/portal/orders" />
      <h2 className="text-2xl font-semibold text-brand-navy">My orders</h2>

      {primary ? (
        <PrimaryOrderCard primary={primary} />
      ) : (
        <p className="mt-6 text-sm text-brand-dark/70">
          No orders yet.{" "}
          <Link href="/checkout" className="text-brand-navy underline">
            Start your first order
          </Link>
        </p>
      )}

      {(orders?.length ?? 0) > 1 && (
        <ul className="mt-8 space-y-2">
          <p className="text-sm font-medium text-brand-dark/70">All orders</p>
          {orders?.slice(1).map((o) => (
            <li key={o.id}>
              <Link
                href={`/portal/orders/${o.id}`}
                className="block rounded-lg border border-brand-border bg-white px-4 py-3 text-sm"
              >
                {o.order_number} · <span className="capitalize">{o.stage.replace(/_/g, " ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <PortalOrdersFooter />
    </div>
  );
}

function PrimaryOrderCard({
  primary,
}: {
  primary: {
    id: string;
    order_number: string;
    stage: string;
    due_date: string | null;
    created_at: string;
    revisions_used: number;
    order_snapshots:
      | { package_name: string; revision_limit: number }
      | { package_name: string; revision_limit: number }[]
      | null;
  };
}) {
  const snap = Array.isArray(primary.order_snapshots)
    ? primary.order_snapshots[0]
    : primary.order_snapshots;
  const revLeft = (snap?.revision_limit ?? 0) - (primary.revisions_used ?? 0);

  return (
    <article className="mt-6 rounded-lg border border-brand-border bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-brand-navy">
            Brand Shoot · {snap?.package_name ?? "Package"}
          </h3>
          <p className="text-xs text-brand-dark/60">Paid {primary.created_at.slice(0, 10)}</p>
        </div>
        <Badge className="capitalize">{primary.stage.replace(/_/g, " ")}</Badge>
      </div>
      <div className="mt-5">
        <OrderStageTracker current={primary.stage} />
      </div>
      <p className="mt-4 text-sm text-brand-dark/75">
        Revisions left: {Math.max(0, revLeft)} of {snap?.revision_limit ?? 0}
        <span className="mx-2">·</span>
        Order {primary.order_number}
        {primary.due_date && (
          <>
            <span className="mx-2">·</span>
            due {primary.due_date}
          </>
        )}
      </p>
      <Button className="mt-4" asChild>
        <Link href={`/portal/orders/${primary.id}`}>Open order workspace</Link>
      </Button>
    </article>
  );
}

function PortalOrdersFooter() {
  return (
    <div className="mt-10 grid gap-6 md:grid-cols-2">
      <div className="rounded-lg border border-brand-border bg-white p-5">
        <h3 className="text-sm font-semibold text-brand-navy">Subscription calendar</h3>
        <p className="mt-2 text-sm text-brand-dark/65">
          When you have Creative Lite or Growth, your monthly content calendar and approval flow
          appears here.
        </p>
        <Button variant="outline" size="sm" className="mt-4" asChild>
          <Link href="/portal/calendar">View calendar</Link>
        </Button>
      </div>
      <UpgradeCard />
    </div>
  );
}