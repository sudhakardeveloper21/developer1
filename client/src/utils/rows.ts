export function flattenRow(row: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = { ...row };
  if (row.package && typeof row.package === "object") {
    next.packageName = (row.package as { name?: string }).name || "";
  }
  if (row.client && typeof row.client === "object") {
    next.clientName = (row.client as { companyName?: string }).companyName || "";
  }
  if (row.user && typeof row.user === "object") {
    const user = row.user as { email?: string; firstName?: string; lastName?: string; accountStatus?: string; role?: string };
    next.email = user.email || "";
    next.name = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email || "";
    next.accountStatus = user.accountStatus || "";
    next.role = user.role || "";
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
    const employee = row.assignedEmployee as { user?: { firstName?: string; lastName?: string; email?: string } };
    next.assigneeName = `${employee.user?.firstName || ""} ${employee.user?.lastName || ""}`.trim() || employee.user?.email || "";
  }
  return next;
}
