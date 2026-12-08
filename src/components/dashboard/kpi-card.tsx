import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  subtitle,
  className,
}: {
  label: string;
  value: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <Card className={cn("border-brand-border shadow-none", className)}>
      <CardContent className="p-4 md:p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-brand-dark/55">{label}</p>
        <p className="mt-2 text-2xl font-semibold text-brand-navy md:text-[1.65rem]">{value}</p>
        {subtitle && <p className="mt-1.5 text-xs leading-relaxed text-brand-dark/65">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}