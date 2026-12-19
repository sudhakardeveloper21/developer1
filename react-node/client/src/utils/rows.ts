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
  }
  return next;
}
