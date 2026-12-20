export type Role =
  | "SUPER_ADMIN"
  | "STUDIO_MANAGER"
  | "SALES_EXECUTIVE"
  | "ACCOUNT_MANAGER"
  | "PRODUCER"
  | "QUALITY_ANALYST"
  | "CLIENT";

const ROLE_PERMISSIONS: Record<Role, string[]> = {
  SUPER_ADMIN: ["admin.manage", "employee.manage", "client.manage", "order.manage", "task.manage", "service.manage", "org.settings"],
  STUDIO_MANAGER: ["employee.manage", "client.manage", "order.manage", "task.manage", "service.manage", "order.view_assigned", "task.view_assigned"],
  SALES_EXECUTIVE: ["client.manage", "order.manage", "order.view_assigned"],
  ACCOUNT_MANAGER: ["client.manage", "order.manage", "task.manage", "order.view_assigned"],
  PRODUCER: ["order.view_assigned", "task.view_assigned"],
  QUALITY_ANALYST: ["task.view_assigned"],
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
  return role === "PRODUCER" || role === "QUALITY_ANALYST";
}
