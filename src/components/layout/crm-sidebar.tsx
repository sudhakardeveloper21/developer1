"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Kanban,
  Package,
  ShoppingBag,
  CreditCard,
  Settings,
  BarChart3,
  Factory,
  UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/constants/roles";
import { canAdministerClientAccounts, canAdministerStaffAccounts, hasPermission } from "@/lib/permissions";

const NAV = [
  {
    href: "/crm",
    label: "Dashboard",
    icon: LayoutDashboard,
    perm: "reports.view",
    also: ["reports.sales", "orders.view", "leads.manage", "*"],
  },
  {
    href: "/crm/staff",
    label: "Staff",
    icon: UserCog,
    perm: "team.manage",
    adminStaffOnly: true,
  },
  {
    href: "/crm/clients",
    label: "Clients",
    icon: Users,
    perm: "clients.manage",
    adminClientsOnly: true,
  },
  {
    href: "/crm/tasks",
    label: "Tasks",
    icon: Kanban,
    perm: "tasks.manage",
    also: ["tasks.view", "*"],
  },
  {
    href: "/crm/settings",
    label: "Settings",
    icon: Settings,
    perm: "org.manage",
    also: ["*"],
  },
  { href: "/crm/leads", label: "Leads", icon: Kanban, perm: "leads.manage", section: "more" },
  {
    href: "/crm/orders",
    label: "Orders",
    icon: ShoppingBag,
    perm: "orders.manage",
    also: ["orders.view", "orders.assigned", "qa.review"],
    section: "more",
  },
  { href: "/crm/packages", label: "Packages", icon: Package, perm: "packages.manage", section: "more" },
  { href: "/crm/production", label: "Production", icon: Factory, perm: "production.manage", section: "more" },
  { href: "/crm/payments", label: "Payments", icon: CreditCard, perm: "orders.manage", section: "more" },
  { href: "/crm/reports", label: "Reports", icon: BarChart3, perm: "reports.view", section: "more" },
];

export function CrmSidebar({ role }: { role: AppRole }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 flex-shrink-0 flex-col border-r border-brand-border bg-brand-navy text-white md:flex">
      <div className="border-b border-white/10 p-5">
        <p className="text-xs uppercase tracking-wider text-white/70">Content Club</p>
        <p className="text-sm font-semibold">Urban Nexus CRM</p>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {NAV.filter((item) => item.section !== "more")
          .filter((item) => {
            if ("adminClientsOnly" in item && item.adminClientsOnly) {
              return canAdministerClientAccounts(role);
            }
            if ("adminStaffOnly" in item && item.adminStaffOnly) {
              return canAdministerStaffAccounts(role);
            }
            return (
              hasPermission(role, "*") ||
              hasPermission(role, item.perm) ||
              ("also" in item && item.also?.some((p) => hasPermission(role, p)))
            );
          })
          .map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  active ? "bg-white/15" : "hover:bg-white/10",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        {NAV.filter((item) => item.section === "more").some(
          (item) =>
            hasPermission(role, "*") ||
            hasPermission(role, item.perm) ||
            ("also" in item && item.also?.some((p) => hasPermission(role, p))),
        ) ? (
          <p className="px-3 pt-4 text-[10px] font-semibold uppercase tracking-wider text-white/45">More</p>
        ) : null}
        {NAV.filter((item) => item.section === "more")
          .filter((item) => {
            if ("adminClientsOnly" in item && item.adminClientsOnly) {
              return canAdministerClientAccounts(role);
            }
            if ("adminStaffOnly" in item && item.adminStaffOnly) {
              return canAdministerStaffAccounts(role);
            }
            return (
              hasPermission(role, "*") ||
              hasPermission(role, item.perm) ||
              ("also" in item && item.also?.some((p) => hasPermission(role, p)))
            );
          })
          .map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  active ? "bg-white/15" : "hover:bg-white/10",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
      </nav>
    </aside>
  );
}