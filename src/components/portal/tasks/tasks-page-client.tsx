"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ClientTaskView, MonthlyPackView } from "@/lib/tasks/types";
import { ClientTaskCard } from "@/components/portal/tasks/client-task-card";
import { MonthlyContentCard } from "@/components/portal/tasks/monthly-content-card";
import { TaskFilters } from "@/components/portal/tasks/task-filters";
import { TaskEmptyState } from "@/components/portal/tasks/task-empty-state";
import { AddTaskModal } from "@/components/portal/tasks/add-task-modal";
import { Button } from "@/components/ui/button";
import { statusBadgeLabel } from "@/lib/tasks/progress";

export function TasksPageClient({
  initialTasks,
  monthlyPacks,
  packageOptions,
}: {
  initialTasks: ClientTaskView[];
  monthlyPacks: MonthlyPackView[];
  packageOptions: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [service, setService] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("latest");
  const [modalOpen, setModalOpen] = useState(false);

  const services = useMemo(
    () =>
      [...new Set(initialTasks.map((t) => t.serviceName).filter(Boolean))] as string[],
    [initialTasks],
  );

  const statuses = useMemo(
    () =>
      [...new Set(initialTasks.map((t) => statusBadgeLabel(t.status, t.revisionRequested)))],
    [initialTasks],
  );

  const filtered = useMemo(() => {
    let list = [...initialTasks];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.taskNumber.toLowerCase().includes(q) ||
          (t.orderNumber?.toLowerCase().includes(q) ?? false),
      );
    }
    if (service) list = list.filter((t) => t.serviceName === service);
    if (status) {
      list = list.filter((t) => statusBadgeLabel(t.status, t.revisionRequested) === status);
    }
    list.sort((a, b) => {
      const ta = new Date(a.submittedAt).getTime();
      const tb = new Date(b.submittedAt).getTime();
      return sort === "oldest" ? ta - tb : tb - ta;
    });
    return list;
  }, [initialTasks, search, service, status, sort]);

  return (
    <div className="-mx-1 max-w-none">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">My Tasks</h1>
          <p className="mt-1 text-sm text-brand-dark/70">
            Create, manage and track your creative requests.
          </p>
        </div>
        <Button className="shrink-0" onClick={() => setModalOpen(true)}>
          + Add Task
        </Button>
      </div>

      <div className="mt-6">
        <TaskFilters
          search={search}
          onSearchChange={setSearch}
          service={service}
          onServiceChange={setService}
          status={status}
          onStatusChange={setStatus}
          sort={sort}
          onSortChange={setSort}
          services={services}
          statuses={statuses}
        />
      </div>

      <div className="mt-6 space-y-4">
        {monthlyPacks.map((pack) => (
          <MonthlyContentCard key={pack.subscriptionId} pack={pack} />
        ))}
        {filtered.map((task) => (
          <ClientTaskCard key={`${task.source}-${task.id}`} task={task} />
        ))}
        {filtered.length === 0 && monthlyPacks.length === 0 ? (
          <TaskEmptyState onAddTask={() => setModalOpen(true)} />
        ) : null}
      </div>

      <AddTaskModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        packages={packageOptions}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}