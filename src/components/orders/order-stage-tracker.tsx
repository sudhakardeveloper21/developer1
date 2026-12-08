import { ORDER_STAGES } from "@/lib/orders/transitions";
import { cn } from "@/lib/utils";

const LABELS: Record<string, string> = {
  paid: "Order paid",
  brief_complete: "Brief complete",
  brief_checked: "Brief checked",
  queued: "Queued",
  in_production: "In production",
  quality_check: "Quality check",
  delivered: "Delivered",
  approved: "Approved",
};

export function OrderStageTracker({
  current,
  compact,
}: {
  current: string;
  compact?: boolean;
}) {
  const idx = ORDER_STAGES.indexOf(current as (typeof ORDER_STAGES)[number]);

  return (
    <ol
      className={cn(
        "flex gap-0 overflow-x-auto pb-1",
        compact ? "text-[10px]" : "text-[11px] sm:text-xs",
      )}
    >
      {ORDER_STAGES.map((stage, i) => {
        const done = i < idx;
        const active = i === idx;
        return (
          <li key={stage} className="flex min-w-[4.5rem] flex-1 flex-col items-stretch sm:min-w-0">
            <div className="flex items-center">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  done || active ? "bg-brand-navy" : "bg-brand-border",
                )}
              />
              {i < ORDER_STAGES.length - 1 && (
                <span
                  className={cn(
                    "mx-0.5 h-0.5 flex-1",
                    i < idx ? "bg-brand-navy" : "bg-brand-border",
                  )}
                />
              )}
            </div>
            <span
              className={cn(
                "mt-1.5 text-center font-medium leading-tight",
                active ? "text-brand-navy" : done ? "text-brand-dark/75" : "text-brand-dark/45",
              )}
            >
              {LABELS[stage] ?? stage}
            </span>
          </li>
        );
      })}
    </ol>
  );
}