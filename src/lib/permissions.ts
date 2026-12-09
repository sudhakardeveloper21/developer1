import type { AppRole } from "@/lib/constants/roles";

const PERMISSIONS: Record<AppRole, string[]> = {
  super_admin: ["*"],
  studio_manager: [
    "orders.manage",
    "orders.view",
    "tasks.manage",
    "tasks.view",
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
    "clients.view",
    "briefs.manage",
    "orders.view",
    "tasks.manage",
    "tasks.view",
    "subscriptions.view",
  ],
  producer: ["orders.assigned", "orders.view", "tasks.view", "deliverables.upload", "time.log"],
  quality_analyst: ["qa.review", "orders.view", "tasks.view"],
  client: ["portal.access"],
};

export function hasPermission(role: AppRole, permission: string): boolean {
  const list = PERMISSIONS[role] ?? [];
  return list.includes("*") || list.includes(permission);
}

export function canAccessCrm(role: AppRole): boolean {
  return role !== "client";
}

/** Client portal accounts — create/list directory: Super Admin only (not managers). */
export function canAdministerClientAccounts(role: AppRole): boolean {
  return role === "super_admin";
}

/** Staff accounts — create/list directory: Super Admin only. */
export function canAdministerStaffAccounts(role: AppRole): boolean {
  return role === "super_admin";
}

/** Manager / lead roles are not used in admin UI (admin handles clients & staff). */
export const HIDDEN_STAFF_APP_ROLES: AppRole[] = ["studio_manager", "account_manager"];