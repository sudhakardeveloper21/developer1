import { TASK_PROGRESS_STAGES, segmentStates } from "@/lib/tasks/progress";
import { cn } from "@/lib/utils";

export function TaskProgressTracker({
  activeIndex,
  className,
}: {
  activeIndex: number;
  className?: string;
}) {
  const states = segmentStates(activeIndex);

  return (
    <div className={cn("w-full", className)}>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {states.map((state, i) => (
          <div key={TASK_PROGRESS_STAGES[i].key} className="min-w-[4.75rem] flex-1">
            <div
              className={cn(
                "h-1.5 rounded-full",
                state === "done" && "bg-brand-navy",
                state === "current" && "bg-brand-accent",
                state === "pending" && "bg-[#E3DADA]",
              )}
              aria-hidden
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 overflow-x-auto">
        {TASK_PROGRESS_STAGES.map((stage, i) => (
          <p
            key={stage.key}
            className={cn(
              "min-w-[4.75rem] flex-1 text-center text-[10px] leading-tight sm:text-[11px]",
              states[i] === "current"
                ? "font-semibold text-brand-navy"
                : states[i] === "done"
                  ? "text-brand-dark/75"
                  : "text-brand-dark/45",
            )}
          >
            {stage.label}
          </p>
        ))}
      </div>
    </div>
  );
}