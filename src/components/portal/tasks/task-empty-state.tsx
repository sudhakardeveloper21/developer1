import Link from "next/link";
import { Button } from "@/components/ui/button";

export function TaskEmptyState({ onAddTask }: { onAddTask: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-brand-border bg-white px-6 py-12 text-center">
      <h3 className="text-lg font-semibold text-brand-navy">No tasks yet</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-brand-dark/70">
        Create a task for ad-hoc creative work, or complete checkout to start a brand shoot. Tasks you add
        here are visible to the Urban Nexus production team.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={onAddTask}>+ Add Task</Button>
        <Button variant="outline" asChild>
          <Link href="/checkout">Browse packages</Link>
        </Button>
      </div>
    </div>
  );
}