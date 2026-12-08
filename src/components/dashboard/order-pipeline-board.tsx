import Link from "next/link";
import type { PipelineCard } from "@/lib/services/pipeline";
import { columnLabel } from "@/lib/services/pipeline";
import { ORDER_STAGES, type OrderStage } from "@/lib/orders/transitions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function OrderPipelineBoard({
  pipeline,
  className,
}: {
  pipeline: Record<OrderStage, PipelineCard[]>;
  className?: string;
}) {
  const columns = ORDER_STAGES.filter((s) => s !== "brief_complete");

  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-brand-navy">Order pipeline</h3>
        <div className="flex flex-wrap gap-1 text-xs text-brand-dark/60">
          {["All", "A · Shoots", "B · Subs", "C · Agents"].map((f) => (
            <span
              key={f}
              className={cn(
                "rounded-md border border-brand-border bg-white px-2 py-1",
                f !== "All" && "opacity-50",
              )}
            >
              {f}
            </span>
          ))}
        </div>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {columns.map((stage) => (
          <div
            key={stage}
            className="flex w-[240px] shrink-0 flex-col rounded-lg border border-brand-border bg-white"
          >
            <div className="border-b border-brand-border px-3 py-2">
              <p className="text-xs font-semibold text-brand-navy">
                {columnLabel(stage)}{" "}
                <span className="font-normal text-brand-dark/50">
                  {(pipeline[stage] ?? []).length}
                </span>
              </p>
            </div>
            <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto p-2">
              {(pipeline[stage] ?? []).map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/crm/orders/${c.id}`}
                    className="block rounded-md border border-brand-border bg-brand-crm/40 p-2.5 text-xs hover:bg-brand-surface/50"
                  >
                    <p className="font-semibold text-brand-navy">{c.businessName}</p>
                    <p className="mt-0.5 text-brand-dark/70">{c.packageLabel}</p>
                    <p className="mt-1 font-mono text-[10px] text-brand-dark/50">{c.orderNumber}</p>
                    {c.dueDate && <p className="mt-1 text-brand-dark/60">Due {c.dueDate}</p>}
                    {c.flags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {c.flags.map((f) => (
                          <Badge key={f} variant="outline" className="text-[10px]">
                            {f}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </Link>
                </li>
              ))}
              {!(pipeline[stage] ?? []).length && (
                <li className="px-2 py-6 text-center text-xs text-brand-dark/45">No orders</li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}