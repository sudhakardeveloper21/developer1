import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { assertRuntimeSecrets, databaseUrl } from "../server/src/config/env.ts";

dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });
assertRuntimeSecrets();
process.env.DATABASE_URL = databaseUrl();

const prisma = new PrismaClient();
const source = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "mysql-migration", "django-export.json");
const data = JSON.parse(fs.readFileSync(source, "utf8"));

function money(rows, field) {
  return rows.reduce((sum, row) => sum + Number(row[field] || 0), 0).toFixed(2);
}

async function main() {
  const checks = [
    ["organizations", data["core.Organization"]?.length || 0, await prisma.organization.count()],
    ["users", data["accounts.User"]?.length || 0, await prisma.user.count()],
    ["administrators", data["accounts.AdministratorProfile"]?.length || 0, await prisma.administratorProfile.count()],
    ["employees", data["accounts.EmployeeProfile"]?.length || 0, await prisma.employeeProfile.count()],
    ["clients", data["accounts.ClientProfile"]?.length || 0, await prisma.clientProfile.count()],
    ["services", data["core.Service"]?.length || 0, await prisma.service.count()],
    ["packages", data["core.Package"]?.length || 0, await prisma.package.count()],
    ["leads", data["core.Lead"]?.length || 0, await prisma.lead.count()],
    ["applications", data["core.SubscriptionApplication"]?.length || 0, await prisma.subscriptionApplication.count()],
    ["subscriptions", data["core.Subscription"]?.length || 0, await prisma.subscription.count()],
    ["orders", data["orders.Order"]?.length || 0, await prisma.order.count()],
    ["tasks", data["tasks.Task"]?.length || 0, await prisma.task.count()],
    ["payments", data["core.PaymentRecord"]?.length || 0, await prisma.paymentRecord.count()],
    ["contracts", data["core.Contract"]?.length || 0, await prisma.contract.count()],
    ["deliverables", data["orders.Deliverable"]?.length || 0, await prisma.deliverable.count()],
    ["notifications", data["core.InAppNotification"]?.length || 0, await prisma.inAppNotification.count()],
    ["activity", data["core.ActivityLog"]?.length || 0, await prisma.activityLog.count()],
  ];
  const mismatches = checks.filter(([, expected, actual]) => expected !== actual);
  const roles = await prisma.user.groupBy({ by: ["role"], _count: { role: true } });
  const paymentTotal = await prisma.paymentRecord.aggregate({ _sum: { amount: true, amountReceived: true } });
  const orderTotal = await prisma.order.aggregate({ _sum: { total: true } });
  console.log(JSON.stringify({
    checks: Object.fromEntries(checks.map(([label, expected, actual]) => [label, { expected, actual }])),
    mismatches: mismatches.map(([label, expected, actual]) => ({ label, expected, actual })),
    roles: Object.fromEntries(roles.map((row) => [row.role, row._count.role])),
    sourcePaymentAmount: money(data["core.PaymentRecord"] || [], "amount"),
    mysqlPaymentAmount: Number(paymentTotal._sum.amount || 0).toFixed(2),
    sourcePaymentReceived: money(data["core.PaymentRecord"] || [], "amount_received"),
    mysqlPaymentReceived: Number(paymentTotal._sum.amountReceived || 0).toFixed(2),
    sourceOrderTotal: money(data["orders.Order"] || [], "total"),
    mysqlOrderTotal: Number(orderTotal._sum.total || 0).toFixed(2),
  }, null, 2));
}

main().finally(() => prisma.$disconnect());
