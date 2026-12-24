export type NavItem = { to: string; label: string; permission?: string; section?: string };

export const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Today", permission: "client.manage", section: "Studio" },
  { to: "/admin/requests", label: "Requests", permission: "client.manage", section: "Studio" },
  { to: "/admin/orders", label: "Orders", permission: "order.manage", section: "Studio" },
  { to: "/admin/tasks", label: "Tasks", permission: "task.manage", section: "Studio" },
  { to: "/admin/clients", label: "Clients", permission: "client.manage", section: "Studio" },
  { to: "/admin/packages", label: "Packages", permission: "service.manage", section: "Studio" },
  { to: "/admin/team", label: "Team", permission: "employee.manage", section: "Studio" },
  { to: "/admin/administrators", label: "Administrators", permission: "admin.manage", section: "Studio" },
  { to: "/admin/payments", label: "Payments", permission: "order.manage", section: "Studio" },
  { to: "/admin/settings", label: "Settings", permission: "org.settings", section: "Studio" },
];

export const EMPLOYEE_NAV: NavItem[] = [
  { to: "/employee", label: "My work", section: "Team" },
  { to: "/employee/tasks", label: "Tasks", section: "Team" },
  { to: "/employee/calendar", label: "Calendar", section: "Team" },
  { to: "/employee/time", label: "My time and credits", section: "Team" },
  { to: "/employee/profile", label: "Profile", section: "Team" },
];

export const CLIENT_NAV: NavItem[] = [
  { to: "/client", label: "Home" },
  { to: "/client/orders", label: "My orders" },
  { to: "/client/invoices", label: "Invoices" },
  { to: "/client/help", label: "Help" },
  { to: "/client/profile", label: "Profile" },
];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ["admin.manage", "employee.manage", "client.manage", "order.manage", "task.manage", "service.manage", "org.settings"],
  STUDIO_MANAGER: ["order.view_assigned", "task.view_assigned"],
  SALES_EXECUTIVE: ["order.view_assigned", "task.view_assigned"],
  ACCOUNT_MANAGER: ["order.view_assigned", "task.view_assigned"],
  PRODUCER: ["order.view_assigned", "task.view_assigned"],
  QUALITY_ANALYST: ["order.view_assigned", "task.view_assigned"],
};

export function navForRole(items: NavItem[], role: string) {
  const allowed = ROLE_PERMISSIONS[role] || [];
  return items.filter((item) => !item.permission || allowed.includes(item.permission));
}
