export type NavItem = { to: string; label: string; permission?: string; section?: string };

export const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Dashboard", permission: "client.manage", section: "Overview" },
  { to: "/admin/subscription-requests", label: "Subscription Requests", permission: "client.manage", section: "Business Management" },
  { to: "/admin/leads", label: "Leads", permission: "client.manage", section: "Business Management" },
  { to: "/admin/clients", label: "Clients", permission: "client.manage", section: "Business Management" },
  { to: "/admin/employees", label: "Employees", permission: "employee.manage", section: "Business Management" },
  { to: "/admin/departments", label: "Departments", permission: "employee.manage", section: "Business Management" },
  { to: "/admin/job-roles", label: "Job Roles", permission: "employee.manage", section: "Business Management" },
  { to: "/admin/administrators", label: "Administrators", permission: "admin.manage", section: "Business Management" },
  { to: "/admin/orders", label: "Orders", permission: "order.manage", section: "Content Operations" },
  { to: "/admin/tasks", label: "Tasks", permission: "task.manage", section: "Content Operations" },
  { to: "/admin/production", label: "Production", permission: "task.manage", section: "Content Operations" },
  { to: "/admin/approvals", label: "Approvals", permission: "task.manage", section: "Content Operations" },
  { to: "/admin/deliverables", label: "Deliverables", permission: "order.manage", section: "Content Operations" },
  { to: "/admin/services", label: "Services", permission: "service.manage", section: "Service Management" },
  { to: "/admin/packages", label: "Packages", permission: "service.manage", section: "Service Management" },
  { to: "/admin/subscriptions", label: "Subscriptions", permission: "client.manage", section: "Service Management" },
  { to: "/admin/payments", label: "Payments", permission: "order.manage", section: "Finance" },
  { to: "/admin/contracts", label: "Contracts", permission: "client.manage", section: "Finance" },
  { to: "/admin/reports", label: "Reports", permission: "client.manage", section: "Administration" },
  { to: "/admin/notifications", label: "Notifications", section: "Administration" },
  { to: "/admin/activity", label: "Activity Logs", permission: "org.settings", section: "Administration" },
  { to: "/admin/settings", label: "Settings", permission: "org.settings", section: "Administration" },
  { to: "/admin/profile", label: "Profile", section: "Administration" },
];

export const EMPLOYEE_NAV: NavItem[] = [
  { to: "/employee", label: "Dashboard", section: "Workspace" },
  { to: "/employee/subscription-requests", label: "Subscription Requests", permission: "client.manage", section: "CRM" },
  { to: "/employee/leads", label: "Leads", permission: "client.manage", section: "CRM" },
  { to: "/employee/clients", label: "Clients", permission: "client.manage", section: "CRM" },
  { to: "/employee/employees", label: "Employees", permission: "employee.manage", section: "CRM" },
  { to: "/employee/departments", label: "Departments", permission: "employee.manage", section: "CRM" },
  { to: "/employee/job-roles", label: "Job Roles", permission: "employee.manage", section: "CRM" },
  { to: "/employee/tasks", label: "My Tasks", section: "Workspace" },
  { to: "/employee/orders", label: "Assigned Orders", section: "Workspace" },
  { to: "/employee/production", label: "Production Board", section: "Workspace" },
  { to: "/employee/calendar", label: "Calendar", section: "Workspace" },
  { to: "/employee/deliverables", label: "Deliverables", section: "Workspace" },
  { to: "/employee/revisions", label: "Revisions", section: "Workspace" },
  { to: "/employee/services", label: "Services", permission: "service.manage", section: "CRM" },
  { to: "/employee/packages", label: "Packages", permission: "service.manage", section: "CRM" },
  { to: "/employee/payments", label: "Payments", permission: "order.manage", section: "CRM" },
  { to: "/employee/contracts", label: "Contracts", permission: "client.manage", section: "CRM" },
  { to: "/employee/reports", label: "Reports", permission: "client.manage", section: "CRM" },
  { to: "/employee/time-logs", label: "Time logs", section: "Workspace" },
  { to: "/employee/credit-logs", label: "Credit logs", section: "Workspace" },
  { to: "/employee/notifications", label: "Notifications", section: "Workspace" },
  { to: "/employee/profile", label: "My Profile", section: "Workspace" },
  { to: "/employee/settings", label: "Settings", section: "Workspace" },
];

export const CLIENT_NAV: NavItem[] = [
  { to: "/client", label: "Dashboard" },
  { to: "/client/explore", label: "Explore Services" },
  { to: "/client/package", label: "My Packages" },
  { to: "/client/orders", label: "My Orders" },
  { to: "/client/tasks", label: "My Tasks" },
  { to: "/client/deliverables", label: "Deliverables" },
  { to: "/client/approvals", label: "Approvals" },
  { to: "/client/payments", label: "Payments" },
  { to: "/client/contracts", label: "Contracts" },
  { to: "/client/reports", label: "Reports" },
  { to: "/client/notifications", label: "Notifications" },
  { to: "/client/profile", label: "My Profile" },
  { to: "/client/settings", label: "Settings" },
  { to: "/client/support", label: "Support" },
];

const EMPLOYEE_PERMISSIONS = ["employee.manage", "client.manage", "order.manage", "task.manage", "service.manage"];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ["admin.manage", "employee.manage", "client.manage", "order.manage", "task.manage", "service.manage", "org.settings"],
  STUDIO_MANAGER: EMPLOYEE_PERMISSIONS,
  SALES_EXECUTIVE: EMPLOYEE_PERMISSIONS,
  ACCOUNT_MANAGER: EMPLOYEE_PERMISSIONS,
  PRODUCER: EMPLOYEE_PERMISSIONS,
  QUALITY_ANALYST: EMPLOYEE_PERMISSIONS,
};

export function navForRole(items: NavItem[], role: string) {
  const allowed = ROLE_PERMISSIONS[role] || [];
  return items.filter((item) => !item.permission || allowed.includes(item.permission));
}
