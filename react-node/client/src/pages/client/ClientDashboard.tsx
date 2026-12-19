import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { WorkflowTracker } from "../../components/WorkflowTracker";

export function ClientDashboard() {
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: () => api<any>("/api/client/dashboard") });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Unable to load dashboard."} />;
  const data = query.data;
  const subscription = data.subscription;
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{data.businessName}</h1>
      <p className="text-sm text-[#475569]">{data.clientName}</p>
      <section className="mt-6 rounded-3xl bg-white p-6">
        <p className="text-xs font-semibold uppercase text-[#6E95D1]">Current package</p>
        <h2 className="mt-2 text-2xl font-semibold text-[#163C6D]">{subscription?.packageSnapshotName || subscription?.package?.name || "No package assigned"}</h2>
        {subscription ? <p className="mt-2 text-sm">Agreed price ₹{subscription.agreedPrice} · {subscription.status}</p> : null}
      </section>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <article className="rounded-3xl bg-white p-5"><p className="text-xs uppercase">Active tasks</p><p className="text-2xl font-semibold">{data.activeTasks.length}</p></article>
        <article className="rounded-3xl bg-white p-5"><p className="text-xs uppercase">Active orders</p><p className="text-2xl font-semibold">{data.activeOrders.length}</p></article>
        <article className="rounded-3xl bg-white p-5"><p className="text-xs uppercase">Outstanding</p><p className="text-2xl font-semibold">₹{data.outstanding}</p></article>
      </div>
      {data.orders?.[0] ? <div className="mt-6"><WorkflowTracker current={data.orders[0].lifecycleStage} /></div> : null}
    </section>
  );
}
