import { prisma } from "../db.js";
import { publicUserSelect } from "../auth/publicUser.js";
import type { Role } from "../auth/permissions.js";
import { seesAssignedWorkOnly } from "../auth/permissions.js";

export type AnalyticsQuery = {
  preset?: string;
  from?: string;
  to?: string;
  clientId?: string;
  employeeId?: string;
  serviceId?: string;
  packageId?: string;
  orderStatus?: string;
  taskStatus?: string;
  paymentStatus?: string;
};

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

export function resolveDateRange(query: AnalyticsQuery) {
  const now = new Date();
  const preset = query.preset || "last_30";
  let from = startOfDay(now);
  let to = endOfDay(now);
  if (preset === "last_7") from = startOfDay(new Date(now.getTime() - 6 * 86400000));
  else if (preset === "last_30") from = startOfDay(new Date(now.getTime() - 29 * 86400000));
  else if (preset === "this_month") from = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));
  else if (preset === "last_month") {
    from = startOfDay(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    to = endOfDay(new Date(now.getFullYear(), now.getMonth(), 0));
  } else if (preset === "this_quarter") {
    const quarter = Math.floor(now.getMonth() / 3) * 3;
    from = startOfDay(new Date(now.getFullYear(), quarter, 1));
  } else if (preset === "this_year") from = startOfDay(new Date(now.getFullYear(), 0, 1));
  else if (preset === "custom" && query.from && query.to) {
    from = startOfDay(new Date(query.from));
    to = endOfDay(new Date(query.to));
  }
  const span = Math.max(to.getTime() - from.getTime(), 86400000);
  return {
    preset,
    from,
    to,
    previousFrom: new Date(from.getTime() - span),
    previousTo: new Date(from.getTime() - 1),
  };
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function seriesByMonth(dates: Date[], from: Date, to: Date) {
  const labels: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  const end = new Date(to.getFullYear(), to.getMonth(), 1);
  while (cursor <= end) {
    labels.push(monthKey(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  const counts = Object.fromEntries(labels.map((label) => [label, 0]));
  for (const date of dates) {
    const key = monthKey(date);
    if (key in counts) counts[key] += 1;
  }
  return { labels, values: labels.map((label) => counts[label]) };
}

function moneySeries(rows: Array<{ createdAt: Date; amount: number }>, from: Date, to: Date) {
  const { labels } = seriesByMonth(rows.map((row) => row.createdAt), from, to);
  const billed = Object.fromEntries(labels.map((label) => [label, 0]));
  for (const row of rows) {
    const key = monthKey(row.createdAt);
    if (key in billed) billed[key] += row.amount;
  }
  return { labels, values: labels.map((label) => Number(billed[label].toFixed(2))) };
}

function countMap(values: string[]) {
  return values.reduce<Record<string, number>>((acc, value) => {
    const key = value || "unknown";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function comparison(current: number, previous: number, previousHasData: boolean) {
  if (!previousHasData) return null;
  if (previous === 0) return current === 0 ? { label: "No change versus previous period", direction: "flat" as const } : null;
  const delta = ((current - previous) / previous) * 100;
  return {
    label: `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}% versus previous period`,
    direction: delta > 0 ? ("up" as const) : delta < 0 ? ("down" as const) : ("flat" as const),
  };
}

function inRange(date: Date | null | undefined, from: Date, to: Date) {
  if (!date) return false;
  return date >= from && date <= to;
}

export async function organizationAnalytics(organizationId: string, query: AnalyticsQuery, scope?: { clientIds?: string[] }) {
  const range = resolveDateRange(query);
  const clientFilter = scope?.clientIds ? { clientId: { in: scope.clientIds } } : {};
  const [clients, subscriptions, orders, tasks, payments, leads, applications, employees, departmentCount, jobRoleCount, activity, deliverables, revisions, timeLogs, creditLogs] = await Promise.all([
    prisma.clientProfile.findMany({ where: { organizationId, accountStatus: { not: "deleted" }, ...(scope?.clientIds ? { id: { in: scope.clientIds } } : {}) } }),
    prisma.subscription.findMany({ where: { organizationId, ...clientFilter } }),
    prisma.order.findMany({ where: { organizationId, ...clientFilter, ...(query.orderStatus ? { workflowStage: query.orderStatus } : {}), ...(query.serviceId ? { serviceId: query.serviceId } : {}), ...(query.packageId ? { packageId: query.packageId } : {}), ...(query.clientId ? { client: { publicId: query.clientId } } : {}) }, include: { service: true, client: true, assignedProducer: { include: { user: { select: publicUserSelect } } } } }),
    prisma.task.findMany({ where: { organizationId, ...clientFilter, ...(query.taskStatus ? { status: query.taskStatus } : {}), ...(query.employeeId ? { assignedEmployeeId: query.employeeId } : {}) }, include: { assignedEmployee: { include: { user: { select: publicUserSelect } } }, client: true } }),
    prisma.paymentRecord.findMany({ where: { organizationId, ...clientFilter, ...(query.paymentStatus ? { status: query.paymentStatus } : {}) } }),
    prisma.lead.findMany({ where: { organizationId } }),
    prisma.subscriptionApplication.findMany({ where: { organizationId }, include: { package: true } }),
    prisma.employeeProfile.findMany({ where: { organizationId, employmentStatus: { not: "deleted" } }, include: { user: { select: publicUserSelect } } }),
    prisma.department.count({ where: { organizationId } }),
    prisma.jobRole.count({ where: { organizationId } }),
    prisma.activityLog.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.deliverable.findMany({ where: { order: { organizationId, ...clientFilter } } }),
    prisma.revisionRequest.findMany({ where: { order: { organizationId, ...clientFilter } } }),
    prisma.timeLog.findMany({ where: { order: { organizationId, ...clientFilter } } }),
    prisma.creditLog.findMany({ where: { order: { organizationId, ...clientFilter } } }),
  ]);

  const periodOrders = orders.filter((row) => inRange(row.createdAt, range.from, range.to));
  const previousOrders = orders.filter((row) => inRange(row.createdAt, range.previousFrom, range.previousTo));
  const periodPayments = payments.filter((row) => inRange(row.createdAt, range.from, range.to));
  const previousPayments = payments.filter((row) => inRange(row.createdAt, range.previousFrom, range.previousTo));
  const billed = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const received = payments.reduce((sum, row) => sum + Number(row.amountReceived), 0);
  const outstanding = payments.reduce((sum, row) => sum + Math.max(Number(row.amount) - Number(row.amountReceived), 0), 0);
  const previousReceived = previousPayments.reduce((sum, row) => sum + Number(row.amountReceived), 0);
  const now = new Date();
  const aging = { "0-30": 0, "31-60": 0, "61-90": 0, "90+": 0 };
  for (const row of payments) {
    const due = Math.max(Number(row.amount) - Number(row.amountReceived), 0);
    if (!due) continue;
    const basis = row.dueDate || row.createdAt;
    const days = Math.floor((now.getTime() - basis.getTime()) / 86400000);
    if (days <= 30) aging["0-30"] += due;
    else if (days <= 60) aging["31-60"] += due;
    else if (days <= 90) aging["61-90"] += due;
    else aging["90+"] += due;
  }

  const workload = employees.map((employee) => ({
    label: `${employee.user.firstName} ${employee.user.lastName}`.trim() || employee.publicId,
    open: tasks.filter((task) => task.assignedEmployeeId === employee.id && !["completed", "cancelled"].includes(task.status)).length,
    review: tasks.filter((task) => task.assignedEmployeeId === employee.id && ["review", "quality_check"].includes(task.status)).length,
    completed: tasks.filter((task) => task.assignedEmployeeId === employee.id && task.status === "completed").length,
  }));

  return {
    range: { preset: range.preset, from: range.from.toISOString(), to: range.to.toISOString() },
    kpis: {
      clients: clients.length,
      employees: employees.length,
      departments: departmentCount,
      jobRoles: jobRoleCount,
      orders: orders.length,
      tasks: tasks.length,
      activeSubscriptions: subscriptions.filter((row) => row.status === "active").length,
      billed,
      received,
      outstanding,
      activeOrders: orders.filter((row) => row.workflowStage !== "completed").length,
      openTasks: tasks.filter((row) => !["completed", "cancelled"].includes(row.status)).length,
      pendingRequests: applications.filter((row) => row.status === "new").length,
      leads: leads.length,
      newLeads: leads.filter((row) => row.status === "new").length,
      qualifiedLeads: leads.filter((row) => row.status === "qualified").length,
      wonLeads: leads.filter((row) => row.status === "converted").length,
      conversionRate: leads.length ? Number(((leads.filter((row) => row.status === "converted").length / leads.length) * 100).toFixed(1)) : null,
      pendingReviews: tasks.filter((row) => ["review", "quality_check"].includes(row.status)).length,
      completedReviews: tasks.filter((row) => row.status === "completed").length,
      revisionRequests: revisions.length,
      overdueTasks: tasks.filter((row) => row.expectedDeliveryDate && row.expectedDeliveryDate < now && !["completed", "cancelled"].includes(row.status)).length,
      overdueReviews: tasks.filter((row) => ["review", "quality_check"].includes(row.status) && row.expectedDeliveryDate && row.expectedDeliveryDate < now).length,
      unassignedTasks: tasks.filter((row) => !row.assignedEmployeeId && !["completed", "cancelled"].includes(row.status)).length,
      completedOrders: orders.filter((row) => row.workflowStage === "completed").length,
      loggedMinutes: timeLogs.reduce((sum, row) => sum + row.minutes, 0),
      creditsConsumed: creditLogs.reduce((sum, row) => sum + row.credits, 0),
      releasedDeliverables: deliverables.filter((row) => row.releaseStatus === "released").length,
      approvalRate: tasks.filter((row) => ["completed", "approved", "review", "quality_check"].includes(row.status)).length
        ? Number(((tasks.filter((row) => ["completed", "approved"].includes(row.status)).length / tasks.filter((row) => ["completed", "approved", "review", "quality_check"].includes(row.status)).length) * 100).toFixed(1))
        : null,
    },
    comparisons: {
      orders: comparison(periodOrders.length, previousOrders.length, previousOrders.length > 0),
      received: comparison(periodPayments.reduce((sum, row) => sum + Number(row.amountReceived), 0), previousReceived, previousPayments.length > 0),
    },
    charts: {
      collections: moneySeries(payments.map((row) => ({ createdAt: row.recordedAt || row.createdAt, amount: Number(row.amountReceived) })), range.from, range.to),
      billed: moneySeries(payments.map((row) => ({ createdAt: row.createdAt, amount: Number(row.amount) })), range.from, range.to),
      received: moneySeries(payments.map((row) => ({ createdAt: row.recordedAt || row.createdAt, amount: Number(row.amountReceived) })), range.from, range.to),
      orderStatus: countMap(orders.map((row) => row.workflowStage)),
      taskStatus: countMap(tasks.map((row) => row.status)),
      leadStatus: countMap(leads.map((row) => row.status)),
      subscriptionStatus: countMap(subscriptions.map((row) => row.status)),
      services: countMap(orders.map((row) => row.service?.name || "Unknown")),
      packages: countMap(applications.map((row) => row.package?.name || "Unknown")),
      subscriptions: seriesByMonth(subscriptions.map((row) => row.createdAt), range.from, range.to),
      orders: seriesByMonth(orders.map((row) => row.createdAt), range.from, range.to),
      tasksCompleted: seriesByMonth(tasks.filter((row) => row.status === "completed").map((row) => row.updatedAt), range.from, range.to),
      leads: seriesByMonth(leads.map((row) => row.createdAt), range.from, range.to),
      reviews: seriesByMonth(tasks.filter((row) => ["completed", "approved", "review", "quality_check"].includes(row.status)).map((row) => row.updatedAt), range.from, range.to),
      aging,
      workload,
    },
    lists: {
      pendingApplications: applications.filter((row) => row.status === "new").slice(0, 8).map((row) => ({ publicId: row.publicId, fullName: row.fullName, packageName: row.package?.name, status: row.status })),
      upcomingDeadlines: tasks.filter((row) => row.expectedDeliveryDate && !["completed", "cancelled"].includes(row.status)).sort((a, b) => Number(a.expectedDeliveryDate) - Number(b.expectedDeliveryDate)).slice(0, 8).map((row) => ({ publicId: row.publicId, title: row.title, due: row.expectedDeliveryDate, status: row.status })),
      attentionOrders: orders.filter((row) => row.workflowStage !== "completed").slice(0, 8).map((row) => ({ publicId: row.publicId, title: row.title, clientName: row.client.accountStatus === "deleted" ? "Deleted" : row.client.companyName, packageSnapshotName: row.packageSnapshotName, workflowStage: row.workflowStage })),
      reviewTasks: tasks.filter((row) => ["review", "quality_check"].includes(row.status)).slice(0, 8).map((row) => ({ publicId: row.publicId, title: row.title, status: row.status })),
      recentPayments: payments.slice().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 8).map((row) => ({ publicId: row.publicId, amount: Number(row.amount), amountReceived: Number(row.amountReceived), status: row.status })),
      recentLeads: leads.slice().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 8).map((row) => ({ publicId: row.publicId, name: row.name, status: row.status, company: row.company })),
      recentActivity: activity.map((row) => ({ id: row.id, event: row.event, message: row.message, createdAt: row.createdAt })),
      upcomingRenewals: subscriptions.filter((row) => row.renewalDate).sort((a, b) => Number(a.renewalDate) - Number(b.renewalDate)).slice(0, 8).map((row) => ({ publicId: row.publicId, packageSnapshotName: row.packageSnapshotName, renewalDate: row.renewalDate, status: row.status })),
    },
  };
}

export async function employeeAnalytics(input: {
  organizationId: string;
  employeeId: string;
  role: Role;
  query: AnalyticsQuery;
}) {
  if (seesAssignedWorkOnly(input.role)) {
    const data = await organizationAnalytics(input.organizationId, input.query);
    const range = resolveDateRange(input.query);
    const employee = await prisma.employeeProfile.findUnique({
      where: { id: input.employeeId },
      include: { user: { select: publicUserSelect } },
    });
    const tasks = await prisma.task.findMany({
      where: { organizationId: input.organizationId, assignedEmployeeId: input.employeeId },
      include: { order: true },
    });
    const orders = await prisma.order.findMany({
      where: {
        organizationId: input.organizationId,
        OR: [{ assignedProducerId: input.employeeId }, { tasks: { some: { assignedEmployeeId: input.employeeId } } }],
      },
      include: { client: { select: { companyName: true, accountStatus: true } } },
    });
    const timeLogs = await prisma.timeLog.findMany({ where: { employeeId: input.employeeId } });
    const creditLogs = await prisma.creditLog.findMany({ where: { employeeId: input.employeeId } });
    const relatedIds = [...tasks.map((row) => row.publicId), ...orders.map((row) => row.publicId)];
    const activity = await prisma.activityLog.findMany({
      where: { organizationId: input.organizationId },
      orderBy: { createdAt: "desc" },
      take: 80,
    });
    data.kpis.openTasks = tasks.filter((row) => !["completed", "cancelled"].includes(row.status)).length;
    data.kpis.pendingReviews = tasks.filter((row) => ["review", "quality_check"].includes(row.status)).length;
    data.kpis.completedReviews = tasks.filter((row) => row.status === "completed").length;
    data.kpis.overdueTasks = tasks.filter((row) => row.expectedDeliveryDate && row.expectedDeliveryDate < new Date() && !["completed", "cancelled"].includes(row.status)).length;
    data.kpis.activeOrders = orders.filter((row) => row.workflowStage !== "completed").length;
    data.kpis.loggedMinutes = timeLogs.reduce((sum, row) => sum + row.minutes, 0);
    data.kpis.creditsConsumed = creditLogs.reduce((sum, row) => sum + row.credits, 0);
    data.charts.taskStatus = countMap(tasks.map((row) => row.status));
    data.charts.orderStatus = countMap(orders.map((row) => row.workflowStage));
    data.charts.tasksCompleted = seriesByMonth(tasks.filter((row) => row.status === "completed").map((row) => row.updatedAt), range.from, range.to);
    data.charts.workload = employee ? [{
      label: `${employee.user.firstName} ${employee.user.lastName}`.trim() || employee.publicId,
      open: tasks.filter((task) => !["completed", "cancelled"].includes(task.status)).length,
      review: tasks.filter((task) => ["review", "quality_check"].includes(task.status)).length,
      completed: tasks.filter((task) => task.status === "completed").length,
    }] : [];
    data.lists.reviewTasks = tasks.filter((row) => ["review", "quality_check"].includes(row.status)).slice(0, 8).map((row) => ({ publicId: row.publicId, title: row.title, status: row.status }));
    data.lists.upcomingDeadlines = tasks.filter((row) => row.expectedDeliveryDate && !["completed", "cancelled"].includes(row.status)).slice(0, 8).map((row) => ({ publicId: row.publicId, title: row.title, due: row.expectedDeliveryDate, status: row.status }));
    data.lists.attentionOrders = orders.filter((row) => row.workflowStage !== "completed").slice(0, 8).map((row) => ({ publicId: row.publicId, title: row.title, clientName: row.client.accountStatus === "deleted" ? "Deleted" : row.client.companyName, packageSnapshotName: row.packageSnapshotName, workflowStage: row.workflowStage }));
    data.lists.recentActivity = activity
      .filter((row) => relatedIds.some((id) => row.message.includes(id)))
      .slice(0, 12)
      .map((row) => ({ id: row.id, event: row.event, message: row.message.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "a team member"), createdAt: row.createdAt }));
    data.kpis.clients = 0;
    data.kpis.billed = 0;
    data.kpis.received = 0;
    data.kpis.outstanding = 0;
    data.kpis.leads = 0;
    data.charts.services = {};
    data.lists.recentPayments = [];
    data.lists.pendingApplications = [];
    data.lists.recentLeads = [];
    return data;
  }
  return organizationAnalytics(input.organizationId, input.query);
}

export async function clientAnalytics(clientId: string, organizationId: string, query: AnalyticsQuery) {
  return organizationAnalytics(organizationId, query, { clientIds: [clientId] });
}
