import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar } from "../../components/ui";
import { OrderCard } from "../../components/OrderCard";
import { clientStageLabel } from "../../components/WorkflowTracker";

function progressFor(orders: any[]) {
  if (!orders.length) return 0;
  const done = orders.filter((order) => ["completed", "approved", "delivered", "final_delivery"].includes(order.workflowStage) || ["approved", "delivered"].includes(order.lifecycleStage)).length;
  return Math.round((done / orders.length) * 100);
}

export function ClientOrdersPage() {
  const query = useQuery({ queryKey: ["/api/client/orders"], queryFn: () => api<{ rows: any[] }>("/api/client/orders") });
  const packages = useQuery({ queryKey: ["/api/client/packages"], queryFn: () => api<{ rows: any[] }>("/api/client/packages") });
  if (query.isLoading || packages.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  const subscriptions = packages.data?.rows || [];
  const grouped = subscriptions.map((subscription) => ({
    id: subscription.id,
    name: subscription.packageSnapshotName || subscription.package?.name || "Package",
    status: subscription.status,
    orders: rows.filter((order) => order.subscriptionId === subscription.id || (!order.subscriptionId && order.packageId === subscription.packageId)),
  }));
  const shown = new Set(grouped.flatMap((group) => group.orders.map((order) => order.publicId)));
  const leftover = rows.filter((order) => !shown.has(order.publicId));
  const leftoverGroups = leftover.reduce((list: Array<{ id: string; name: string; status: string; orders: any[] }>, order) => {
    const name = order.packageSnapshotName || order.package?.name || "Your orders";
    const existing = list.find((group) => group.name === name);
    if (existing) existing.orders.push(order);
    else list.push({ id: `package-${order.packageId || order.publicId}`, name, status: "", orders: [order] });
    return list;
  }, []);
  const groups = grouped.length || leftoverGroups.length ? [...grouped, ...leftoverGroups] : [{ id: "all", name: "Your orders", status: "", orders: rows }];

  return (
    <section className="space-y-6">
      <PageHeader title="My orders" description="Each order shows its tasks, progress, and the latest production updates." />
      {rows.length === 0 ? <EmptyState title="No orders yet" message="Approved packages will generate your orders here." /> : groups.map((group) => (
        <Card key={group.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{group.name}</h2>
              <p className="mt-1 text-sm text-[#5B6778]">{group.orders.length} included orders · {group.orders.filter((order) => clientStageLabel(order.workflowStage) === "Delivered").length} completed</p>
              <p className="mt-1 text-sm text-[#5B6778]">Clients can request revisions 2 times only per order.</p>
            </div>
            {group.status ? <span className="text-sm text-[#163C6D]">{group.status}</span> : null}
          </div>
          <div className="mt-3"><ProgressBar value={progressFor(group.orders)} /></div>
          <div className="mt-4 space-y-3">
            {group.orders.length === 0 ? <p className="text-sm text-[#5B6778]">No orders in this package yet.</p> : group.orders.map((order) => (
              <OrderCard key={order.publicId} order={order} href={`/client/orders/${order.publicId}`} clientFacing />
            ))}
          </div>
        </Card>
      ))}
    </section>
  );
}
