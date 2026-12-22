import { prisma } from "../db.js";
import { publicUserSelect } from "../auth/publicUser.js";
import type { CurrentUser } from "../types.js";
import { requireOrganizationId } from "./org.js";
import type { ReportPayload } from "../reports/export.js";

function money(value: unknown) {
  return Number(value || 0).toFixed(2);
}

export async function clientReport(user: CurrentUser, kind: string, from = "", to = "", status = ""): Promise<ReportPayload> {
  const profile = user.clientProfile;
  if (!profile) throw new Error("Client access only.");
  const created = dateFilter(from, to);
  const tasks = await prisma.task.findMany({ where: { clientId: profile.id, ...created, ...(status ? { status } : {}) }, take: 200, orderBy: { createdAt: "desc" } });
  const orders = await prisma.order.findMany({ where: { clientId: profile.id, ...created, ...(status ? { orderStatus: status } : {}) }, take: 200, orderBy: { createdAt: "desc" } });
  const payments = await prisma.paymentRecord.findMany({ where: { clientId: profile.id, ...created, ...(status ? { status } : {}) } });
  const subscriptions = await prisma.subscription.findMany({ where: { clientId: profile.id }, include: { package: true } });
  const deliverables = await prisma.deliverable.findMany({ where: { order: { clientId: profile.id }, clientVisible: true } });
  const titles: Record<string, string> = {
    monthly: "Monthly work summary",
    tasks: "Task progress report",
    orders: "Order progress report",
    deliverables: "Completed deliverables report",
    usage: "Subscription usage report",
    payments: "Payment statement",
    outstanding: "Outstanding balance report",
  };
  let rows: Array<Record<string, string>> = [];
  if (kind === "monthly" || kind === "tasks") {
    rows = tasks.map((task) => ({ id: task.publicId, name: task.title, status: task.status, date: task.createdAt.toISOString().slice(0, 10) }));
  } else if (kind === "orders") {
    rows = orders.map((order) => ({ id: order.publicId, name: order.title || order.packageSnapshotName, status: order.lifecycleStage || order.workflowStage, date: order.createdAt.toISOString().slice(0, 10) }));
  } else if (kind === "deliverables") {
    rows = deliverables.map((row) => ({ id: row.publicId, name: row.title, status: row.releaseStatus, date: row.createdAt.toISOString().slice(0, 10) }));
  } else if (kind === "usage") {
    rows = subscriptions.map((row) => ({ id: row.publicId, name: row.packageSnapshotName || row.package.name, status: row.status, date: row.startDate ? row.startDate.toISOString().slice(0, 10) : "" }));
  } else {
    rows = payments.map((row) => ({
      id: row.publicId,
      name: row.method || "Manual",
      status: row.status,
      date: row.createdAt.toISOString().slice(0, 10),
      amount: money(row.amount),
      received: money(row.amountReceived),
      outstanding: money(Math.max(Number(row.amount) - Number(row.amountReceived), 0)),
    }));
    if (kind === "outstanding") rows = rows.filter((row) => Number(row.outstanding) > 0);
  }
  const billed = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const received = payments.reduce((sum, row) => sum + Number(row.amountReceived), 0);
  return {
    title: titles[kind] || "Report",
    owner: profile.companyName,
    period: `${from || "start"} to ${to || new Date().toISOString().slice(0, 10)}`,
    demo: user.email.endsWith("@demo.contentclub.example"),
    rows,
    totals: { records: rows.length, billed: billed.toFixed(2), received: received.toFixed(2), outstanding: Math.max(billed - received, 0).toFixed(2) },
  };
}

export async function adminReport(user: CurrentUser, kind: string, from = "", to = "", status = ""): Promise<ReportPayload> {
  const organizationId = requireOrganizationId(user);
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  const created = dateFilter(from, to);
  const titles: Record<string, string> = {
    clients: "Client report",
    subscriptions: "Subscription report",
    orders: "Order report",
    tasks: "Task report",
    revenue: "Revenue report",
    payments: "Payment report",
    outstanding: "Outstanding payments report",
    workload: "Employee workload report",
  };
  let rows: Array<Record<string, string>> = [];
  if (kind === "clients") {
    const clients = await prisma.clientProfile.findMany({ where: { organizationId }, include: { user: { select: publicUserSelect } } });
    rows = clients.map((row) => ({ id: row.publicId, name: row.accountStatus === "deleted" || row.user.deletedAt ? "Deleted" : row.companyName, status: row.accountStatus === "deleted" || row.user.deletedAt ? "deleted" : row.user.accountStatus, date: "" }));
  } else if (kind === "subscriptions") {
    const subscriptions = await prisma.subscription.findMany({ where: { organizationId, ...(status ? { status } : {}) }, include: { client: true } });
    rows = subscriptions.map((row) => ({ id: row.publicId, name: row.client.accountStatus === "deleted" ? "Deleted" : row.client.companyName, status: row.status, date: row.periodEnd ? row.periodEnd.toISOString().slice(0, 10) : "" }));
  } else if (kind === "orders") {
    const orders = await prisma.order.findMany({ where: { organizationId, ...created, ...(status ? { orderStatus: status } : {}) }, include: { client: true }, take: 300 });
    rows = orders.map((row) => ({ id: row.publicId, name: row.client.accountStatus === "deleted" ? "Deleted" : row.client.companyName, status: row.lifecycleStage || row.workflowStage, date: row.createdAt.toISOString().slice(0, 10) }));
  } else if (kind === "tasks") {
    const tasks = await prisma.task.findMany({ where: { organizationId, ...created, ...(status ? { status } : {}) }, take: 300 });
    rows = tasks.map((row) => ({ id: row.publicId, name: row.title, status: row.status, date: row.createdAt.toISOString().slice(0, 10) }));
  } else if (kind === "workload") {
    const employees = await prisma.employeeProfile.findMany({ where: { organizationId }, include: { user: { select: publicUserSelect }, assignedTasks: true } });
    rows = employees.map((row) => ({
      id: row.publicId,
      name: row.employmentStatus === "deleted" || row.user.deletedAt ? "Deleted" : `${row.user.firstName} ${row.user.lastName}`.trim() || row.user.email,
      status: String(row.assignedTasks.filter((task) => task.status !== "completed").length),
      date: "",
    }));
  } else {
    const payments = await prisma.paymentRecord.findMany({ where: { organizationId, ...created, ...(status ? { status } : {}) }, include: { client: true }, take: 300 });
    rows = payments.map((row) => ({
      id: row.publicId,
      name: row.client.accountStatus === "deleted" ? "Deleted" : row.client.companyName,
      status: row.status,
      date: row.createdAt.toISOString().slice(0, 10),
      amount: money(row.amount),
      received: money(row.amountReceived),
      outstanding: money(Math.max(Number(row.amount) - Number(row.amountReceived), 0)),
    }));
    if (kind === "outstanding") rows = rows.filter((row) => Number(row.outstanding) > 0);
  }
  const payments = await prisma.paymentRecord.findMany({ where: { organizationId } });
  const billed = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const received = payments.reduce((sum, row) => sum + Number(row.amountReceived), 0);
  return {
    title: titles[kind] || "Report",
    owner: org?.name || "",
    period: `${from || "start"} to ${to || new Date().toISOString().slice(0, 10)}`,
    demo: org?.name === "Content Club Demo",
    rows,
    totals: { records: rows.length, billed: billed.toFixed(2), received: received.toFixed(2), outstanding: Math.max(billed - received, 0).toFixed(2) },
  };
}

function dateFilter(from: string, to: string) {
  if (!from && !to) return {};
  return {
    createdAt: {
      ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
    },
  };
}
