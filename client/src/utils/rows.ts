export function flattenRow(row: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = { ...row };
  if (row.package && typeof row.package === "object") {
    next.packageName = (row.package as { name?: string }).name || "";
  }
  if (row.client && typeof row.client === "object") {
    const client = row.client as { companyName?: string; accountStatus?: string; user?: { deletedAt?: string | null } };
    next.clientName = client.accountStatus === "deleted" || client.user?.deletedAt ? "Deleted" : client.companyName || "";
  }
  if (row.user && typeof row.user === "object") {
    const user = row.user as { email?: string; firstName?: string; lastName?: string; accountStatus?: string; role?: string; deletedAt?: string | null };
    const deleted = Boolean(user.deletedAt) || row.accountStatus === "deleted" || row.employmentStatus === "deleted";
    next.email = deleted ? "" : user.email || "";
    next.name = deleted ? "Deleted" : `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email || "";
    next.accountStatus = deleted ? "deleted" : user.accountStatus || "";
    next.role = user.role || "";
  }
  if (typeof row.administratorRole === "string") {
    const role = row.administratorRole.replace(/_/g, " ").trim();
    next.administratorRole = !role || role.toLowerCase() === "super admin" ? "Admin" : role;
  }
  if (row.accountStatus === "deleted" && typeof row.companyName === "string") {
    next.companyName = "Deleted";
  }
  if (row.service && typeof row.service === "object") {
    next.serviceName = (row.service as { name?: string }).name || "";
  }
  if (row.order && typeof row.order === "object") {
    next.orderId = (row.order as { publicId?: string }).publicId || "";
    next.orderTitle = (row.order as { title?: string }).title || "";
  }
  if (row.assignedDepartment && typeof row.assignedDepartment === "object") {
    next.departmentName = (row.assignedDepartment as { name?: string }).name || String(row.department || "");
  } else if (row.department) {
    next.departmentName = row.department;
  }
  if (row.assignedJobRole && typeof row.assignedJobRole === "object") {
    next.jobRoleName = (row.assignedJobRole as { name?: string }).name || String(row.designation || "");
  } else if (row.designation) {
    next.jobRoleName = row.designation;
  }
  if (row.department && typeof row.department === "object") {
    next.departmentName = (row.department as { name?: string }).name || "";
  }
  if (row.assignedEmployee && typeof row.assignedEmployee === "object") {
    const employee = row.assignedEmployee as { employmentStatus?: string; user?: { firstName?: string; lastName?: string; email?: string; deletedAt?: string | null } };
    next.assigneeName = employee.employmentStatus === "deleted" || employee.user?.deletedAt
      ? "Deleted"
      : `${employee.user?.firstName || ""} ${employee.user?.lastName || ""}`.trim() || employee.user?.email || "";
  }
  return next;
}
