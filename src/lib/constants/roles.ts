export const ROLES = [
  "super_admin",
  "studio_manager",
  "sales_executive",
  "account_manager",
  "producer",
  "quality_analyst",
  "client",
] as const;

export type AppRole = (typeof ROLES)[number];

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  studio_manager: "Studio Manager",
  sales_executive: "Sales Executive",
  account_manager: "Account Manager",
  producer: "Producer / Designer",
  quality_analyst: "Quality Analyst",
  client: "Client",
};

export const INTERNAL_ROLES: AppRole[] = ROLES.filter((r) => r !== "client");

export function dashboardPathForRole(role: AppRole): string {
  if (role === "client") return "/portal";
  return "/crm";
}