import Link from "next/link";
import type { MonthlyPackView } from "@/lib/tasks/types";
import { Button } from "@/components/ui/button";

export function MonthlyContentCard({ pack }: { pack: MonthlyPackView }) {
  return (
    <article className="rounded-xl border border-brand-border bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-brand-navy md:text-lg">{pack.title}</h3>
          <p className="mt-1 text-sm text-brand-dark/70">{pack.subtitle}</p>
        </div>
        <Button size="sm" className="shrink-0" asChild>
          <Link href={`/portal/calendar?subscription=${pack.subscriptionId}`}>{pack.approvalLabel}</Link>
        </Button>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {pack.items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="min-w-[9.5rem] shrink-0 rounded-lg bg-brand-surface/60 px-3 py-2.5 text-sm transition-colors hover:bg-brand-surface"
          >
            <p className="font-bold text-brand-navy">{item.dateLabel}</p>
            <p className="mt-0.5 font-medium text-brand-dark/85">{item.title}</p>
            <p className="text-xs text-brand-dark/55">{item.format}</p>
          </Link>
        ))}
        {pack.moreCount > 0 ? (
          <Link
            href={pack.calendarHref}
            className="flex min-w-[9.5rem] shrink-0 items-center justify-center rounded-lg bg-brand-surface/40 px-3 py-2 text-sm font-semibold text-brand-navy"
          >
            +{pack.moreCount} more in calendar
          </Link>
        ) : null}
      </div>

      {pack.approvalDeadline ? (
        <p className="mt-3 text-xs text-brand-dark/60">{pack.approvalDeadline}</p>
      ) : null}
    </article>
  );
}