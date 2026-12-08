import { statusBadgeLabel } from "@/lib/tasks/progress";
import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  Submitted: "bg-[#E8EEF8] text-brand-navy",
  "Under review": "bg-[#E8EEF8] text-brand-navy",
  Queued: "bg-[#F0EBE8] text-brand-dark/80",
  "In production": "bg-[#E3EEF9] text-brand-navy",
  "Quality check": "bg-[#FFF4E5] text-[#8A5A00]",
  Delivered: "bg-[#E6F4EA] text-[#1B5E34]",
  Completed: "bg-[#E6F4EA] text-[#1B5E34]",
  "Awaiting approval": "bg-[#FFF4E5] text-[#8A5A00]",
  "Revision requested": "bg-[#FCE8E8] text-[#8B1E1E]",
};

export function TaskStatusBadge({
  status,
  revisionRequested,
}: {
  status: string;
  revisionRequested?: boolean;
}) {
  const label = statusBadgeLabel(status, revisionRequested);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
        TONES[label] ?? "bg-brand-cream text-brand-navy",
      )}
    >
      {label}
    </span>
  );
}