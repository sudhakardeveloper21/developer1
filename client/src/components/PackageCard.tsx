import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatINR } from "../lib/format";
import { StatusBadge } from "./ui";

export function PackageCard({
  pkg,
  href,
  showPrice = false,
  actions,
}: {
  pkg: {
    slug: string;
    name: string;
    description?: string;
    badge?: string;
    billingType?: string;
    basePrice?: unknown;
    gstRate?: unknown;
    publicationStatus?: string;
    status?: string;
    service?: { name?: string };
    deliverables?: Array<{ text: string } | string>;
    orderTemplates?: unknown[];
    _count?: { orders?: number };
    turnaroundDays?: number;
    revisionsIncluded?: number;
  };
  href: string;
  showPrice?: boolean;
  actions?: ReactNode;
}) {
  const deliverables = (pkg.deliverables || []).map((item) => (typeof item === "string" ? item : item.text));
  return (
    <article className="flex h-full flex-col rounded-xl border border-[#E1DFE2] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[#6E95D1]">{pkg.service?.name || "Package"}</p>
          <h3 className="mt-1 text-lg font-semibold text-[#101D30]">{pkg.name}</h3>
        </div>
        {pkg.badge ? <span className="rounded-md bg-[#DCE5F5] px-2 py-1 text-xs font-medium text-[#163C6D]">{pkg.badge}</span> : null}
      </div>
      <p className="mt-2 text-sm text-[#5B6778]">{pkg.billingType === "subscription" ? "Subscription" : "One-time"} · {pkg.orderTemplates?.length || 0} configured orders</p>
      {showPrice ? <p className="mt-3 text-sm tabular text-[#101D30]">{formatINR(pkg.basePrice)} · GST {Number(pkg.gstRate || 0)}%</p> : null}
      <ul className="mt-3 flex-1 space-y-1 text-sm text-[#5B6778]">
        {deliverables.slice(0, 4).map((item) => <li key={item}>{item}</li>)}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-3">
        <StatusBadge value={pkg.publicationStatus || pkg.status} />
        <div className="flex items-center gap-3">
          {actions}
          <Link className="text-sm font-medium text-[#163C6D]" to={href}>Open package</Link>
        </div>
      </div>
    </article>
  );
}
