export type Role =
  | "SUPER_ADMIN"
  | "STUDIO_MANAGER"
  | "SALES_EXECUTIVE"
  | "ACCOUNT_MANAGER"
  | "PRODUCER"
  | "QUALITY_ANALYST"
  | "CLIENT";

const TEAM_PERMISSIONS = ["order.view_assigned", "task.view_assigned"];

const ROLE_PERMISSIONS: Record<Role, string[]> = {
  SUPER_ADMIN: ["admin.manage", "employee.manage", "client.manage", "order.manage", "task.manage", "service.manage", "org.settings"],
  STUDIO_MANAGER: TEAM_PERMISSIONS,
  SALES_EXECUTIVE: TEAM_PERMISSIONS,
  ACCOUNT_MANAGER: TEAM_PERMISSIONS,
  PRODUCER: TEAM_PERMISSIONS,
  QUALITY_ANALYST: TEAM_PERMISSIONS,
  CLIENT: ["client.view_own"],
};

export function hasPermission(role: Role, permission: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function portalForRole(role: Role): string {
  if (role === "CLIENT") return "/client";
  if (role === "SUPER_ADMIN") return "/admin";
  return "/employee";
}

export function isAdminRole(role: Role): boolean {
  return role === "SUPER_ADMIN";
}

export function isEmployeeRole(role: Role): boolean {
  return ["STUDIO_MANAGER", "SALES_EXECUTIVE", "ACCOUNT_MANAGER", "PRODUCER", "QUALITY_ANALYST"].includes(role);
}

export function seesAssignedWorkOnly(role: Role): boolean {
  return isEmployeeRole(role);
}
