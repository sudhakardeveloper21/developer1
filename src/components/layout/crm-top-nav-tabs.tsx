"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/crm", label: "Pipeline", match: ["/crm", "/crm/orders", "/crm/leads"] },
  { href: "/crm/subscriptions", label: "Subscriptions" },
  { href: "/crm/clients", label: "Clients" },
  { href: "/crm/production", label: "Capacity" },
] as const;

export function CrmTopNavTabs() {
  const pathname = usePathname();

  return (
    <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 md:px-6">
      {TABS.map((tab) => {
        const active =
          pathname === tab.href ||
          ("match" in tab &&
            tab.match?.some((m) => pathname === m || pathname.startsWith(`${m}/`)));
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}