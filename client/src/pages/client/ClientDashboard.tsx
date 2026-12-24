import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Card, EmptyState, ErrorState, LoadingState } from "../../components/ui";
import { OrderCard } from "../../components/OrderCard";
import { ClientLogo, EmployeeAvatar } from "../../components/identity";
import { greetingForDate } from "../../lib/greeting";
import { useSession } from "../../hooks/useSession";

function nextStep(orders: any[]) {
  const waitingBrief = orders.find((order) => ["submitted", "requested", "requirements_review"].includes(order.workflowStage) || ["requested"].includes(order.lifecycleStage));
  if (waitingBrief) return { title: "Send your brief to start production", body: "Production starts the day your brief is in.", to: `/client/orders/${waitingBrief.publicId}`, action: "Fill the brief" };
  const review = orders.find((order) => ["client_review", "submitted_to_client"].includes(order.workflowStage) || order.lifecycleStage === "delivered");
  if (review) return { title: "Your files are ready for review", body: "Approve what you like, and mark anything you want changed in one go.", to: `/client/orders/${review.publicId}`, action: "Review files" };
  if (orders.length) return { title: "In production, nothing needed from you", body: "We will message you when files are ready.", to: `/client/orders/${orders[0].publicId}`, action: "Open order" };
  return { title: "Nothing needed from you", body: "Your orders will appear here after a request is approved.", to: "/client/orders", action: "My orders" };
}

export function ClientDashboard() {
  const session = useSession();
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: () => api<any>("/api/client/dashboard") });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Unable to load home."} onRetry={() => query.refetch()} />;
  const data = query.data;
  const orders = data.orders || [];
  const subscriptions = data.subscriptions || [];
  const step = nextStep(orders);
  const firstName = (data.clientName || session.data?.firstName || "there").split(" ")[0];
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <ClientLogo name={data.businessName || firstName} src={data.companyLogo} size={56} />
        <EmployeeAvatar name={data.clientName || firstName} src={data.profileImage} size={48} />
        <div>
          <h1 className="text-[28px] font-semibold text-[#101D30]">{greetingForDate(new Date())}, {firstName}</h1>
          <p className="mt-1 text-sm text-[#5B6778]">{data.businessName || "Here's what needs you today."}</p>
        </div>
      </div>
      <p className="sr-only">Here's what needs you today.</p>
      <div className="rounded-xl bg-[#163C6D] p-6 text-white">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#DCE5F5]">Next step</p>
        <h2 className="mt-2 text-2xl font-semibold">{step.title}</h2>
        <p className="mt-2 text-sm text-[#DCE5F5]">{step.body}</p>
        <Link className="mt-4 inline-flex rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#163C6D]" to={step.to}>{step.action}</Link>
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.7fr)]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">My orders</h2>
            <Link className="text-sm text-[#163C6D]" to="/client/orders">See all</Link>
          </div>
          {subscriptions.length === 0 && orders.length === 0 ? <EmptyState title="No orders yet" message="Approved work will appear here." /> : null}
          {(subscriptions.length ? subscriptions : [{ id: "ungrouped", packageSnapshotName: "Your work", status: "active" }]).map((subscription: any) => {
            const grouped = orders.filter((order: any) => subscription.id === "ungrouped" || order.subscriptionId === subscription.id || (!order.subscriptionId && order.packageId === subscription.packageId));
            if (subscription.id !== "ungrouped" && grouped.length === 0 && orders.length > 0 && subscriptions.length > 0) {
              // still show package even if orders have not been generated yet
            }
            return (
              <Card key={subscription.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{subscription.packageSnapshotName || subscription.package?.name || "Package"}</h3>
                    <p className="text-sm text-[#5B6778]">{grouped.length} included orders · {grouped.filter((order: any) => ["completed", "approved", "delivered"].includes(order.workflowStage) || order.lifecycleStage === "approved").length} completed</p>
                    <p className="mt-1 text-sm text-[#5B6778]">Clients can request revisions 2 times only per order.</p>
                  </div>
                  <span className="text-sm text-[#163C6D]">{subscription.status}</span>
                </div>
                <div className="mt-4 space-y-3">
                  {grouped.length === 0 ? <p className="text-sm text-[#5B6778]">Orders for this package will appear after approval.</p> : grouped.slice(0, 4).map((order: any) => (
                    <OrderCard key={order.publicId} order={order} href={`/client/orders/${order.publicId}`} clientFacing />
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="text-sm font-semibold">Your Content Club team</h2>
            <p className="mt-2 text-sm text-[#5B6778]">Questions about a brief, a file or a date? Message us; we reply within one working day.</p>
            <Link className="mt-4 inline-flex text-sm font-medium text-[#163C6D]" to="/client/help">Help</Link>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Invoices</h2>
            <p className="mt-2 text-sm text-[#5B6778]">{(data.payments || []).length} invoices</p>
            <Link className="mt-3 inline-flex text-sm font-medium text-[#163C6D]" to="/client/invoices">View invoices</Link>
          </Card>
          <Card className="bg-[#DCE5F5]">
            <h2 className="text-sm font-semibold">Need more content?</h2>
            <p className="mt-2 text-sm text-[#5B6778]">Tell us what you need and we'll suggest a package.</p>
            <Link className="mt-3 inline-flex text-sm font-medium text-[#163C6D]" to="/client/help">Send an enquiry</Link>
          </Card>
        </div>
      </div>
    </section>
  );
}
