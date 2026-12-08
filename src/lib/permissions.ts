import type { AppRole } from "@/lib/constants/roles";

const PERMISSIONS: Record<AppRole, string[]> = {
  super_admin: ["*"],
  studio_manager: [
    "orders.manage",
    "orders.view",
    "production.manage",
    "clients.view",
    "reports.view",
    "team.view",
  ],
  sales_executive: [
    "leads.manage",
    "clients.view",
    "packages.view",
    "reports.sales",
  ],
  account_manager: [
    "clients.manage",
    "briefs.manage",
    "orders.view",
    "subscriptions.view",
  ],
  producer: ["orders.assigned", "orders.view", "deliverables.upload", "time.log"],
  quality_analyst: ["qa.review", "orders.view"],
  client: ["portal.access"],
};

export function hasPermission(role: AppRole, permission: string): boolean {
  const list = PERMISSIONS[role] ?? [];
  return list.includes("*") || list.includes(permission);
}

export function canAccessCrm(role: AppRole): boolean {
  return role !== "client";
}