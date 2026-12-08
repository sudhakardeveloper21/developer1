import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PortalSubNav } from "@/components/layout/portal-chrome";
import { TasksPageClient } from "@/components/portal/tasks/tasks-page-client";
import {
  fetchClientPurchasedPackages,
  fetchClientTaskBoard,
} from "@/lib/services/client-tasks";

export default async function PortalTasksPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!client) {
    return (
      <div>
        <PortalSubNav active="/portal/tasks" />
        <p className="text-sm text-brand-dark/70">Your client profile is not linked yet.</p>
      </div>
    );
  }

  const { tasks, monthlyPacks, tasksTableReady } = await fetchClientTaskBoard(client.id);
  const packageOptions = await fetchClientPurchasedPackages(client.id);

  return (
    <div>
      <PortalSubNav active="/portal/tasks" />
      {!tasksTableReady ? (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Portal task submissions require the latest database migration (
          <code className="text-xs">20251208180000_client_tasks.sql</code>). Order-based tasks still
          appear below.
        </p>
      ) : null}
      <TasksPageClient
        initialTasks={tasks}
        monthlyPacks={monthlyPacks}
        packageOptions={packageOptions}
      />
    </div>
  );
}