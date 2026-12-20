import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { PageHeader } from "../../components/ui";
import { ClientTaskModal } from "../../components/ClientTaskModal";
import { useToast } from "../../components/Toast";
import { Button } from "../../components/ui";

export function ClientTasksPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const orders = useQuery({ queryKey: ["client-orders"], queryFn: () => api<{ rows: any[] }>("/api/client/orders") });
  const [open, setOpen] = useState(false);

  return (
    <section className="space-y-6">
      <PageHeader title="My Tasks" description="Submit and track work against your active orders." actions={<Button onClick={() => setOpen(true)}>Add Task</Button>} />
      <ClientTaskModal
        open={open}
        orders={orders.data?.rows || []}
        onClose={() => setOpen(false)}
        onCreated={async () => {
          toast("Task submitted successfully.");
          setOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["/api/client/tasks"] });
        }}
      />
      <ResourceListPage nested title="Task records" endpoint="/api/client/tasks" detailBase="/client/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "orderId", label: "Order" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}
