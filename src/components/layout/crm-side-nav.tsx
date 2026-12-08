"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const SIDE = [
  { href: "/crm/leads", label: "Leads" },
  { href: "/crm/orders", label: "Orders board" },
  { href: "/crm/tasks", label: "Client tasks" },
  { href: "/crm/packages", label: "Packages" },
  { href: "/crm/payments", label: "Payments" },
  { href: "/crm/team", label: "Team" },
  { href: "/crm/reports", label: "Reports" },
  { href: "/crm/settings", label: "Settings" },
] as const;

export function CrmSideNav() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-44 shrink-0 lg:block">
      <ul className="space-y-1 text-sm">
        {SIDE.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className={cn(
                "block rounded-md px-2 py-1.5 text-brand-dark/80 hover:bg-white",
                pathname.startsWith(s.href) && "bg-white font-medium text-brand-navy",
              )}
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}