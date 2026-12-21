import fs from "node:fs";
import path from "node:path";
import {
  EMAIL_TEMPLATE_INVENTORY,
  accountStatusEmail,
  adminWelcomeEmail,
  applicationApprovedEmail,
  applicationReceivedEmail,
  applicationRejectedEmail,
  clientWelcomeEmail,
  contractEmail,
  deliverableEmail,
  employeeWelcomeEmail,
  genericNotificationEmail,
  loginOtpEmail,
  orderEmail,
  passwordChangedEmail,
  passwordResetLinkEmail,
  passwordResetOtpEmail,
  paymentEmail,
  subscriptionActivatedEmail,
  subscriptionStatusEmail,
  taskEmail,
} from "../server/src/email/templates.js";

if (process.env.NODE_ENV === "production") {
  console.error("Email previews are development-only.");
  process.exit(1);
}

const outDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "email-previews");
fs.mkdirSync(outDir, { recursive: true });

const samples = [
  ["01-login-otp", loginOtpEmail({ firstName: "Asha", code: "482193", expiresIn: "5 minutes" })],
  ["02-password-reset-otp", passwordResetOtpEmail({ firstName: "Asha", code: "193847", expiresIn: "5 minutes" })],
  ["03-employee-welcome", employeeWelcomeEmail({ firstName: "Asha", employeeId: "EMP-0001", department: "Production", jobRole: "Producer", organizationName: "urban nexus", activationUrl: "https://example.test/activate/token", expiresIn: "72 hours" })],
  ["04-client-welcome", clientWelcomeEmail({ clientName: "Priya Shah", clientId: "CLT-0001", companyName: "Northwind Studio With A Very Long Company Name", packageName: "Spark", activationUrl: "https://example.test/activate/token", expiresIn: "72 hours" })],
  ["05-admin-welcome", adminWelcomeEmail({ firstName: "Admin", activationUrl: "https://example.test/activate/token", expiresIn: "72 hours" })],
  ["06-password-reset-link", passwordResetLinkEmail({ firstName: "Asha", resetUrl: "https://example.test/password-change/token", expiresIn: "20 minutes" })],
  ["07-password-changed", passwordChangedEmail({ firstName: "Asha", changedAt: new Date("2026-12-21T08:00:00.000Z") })],
  ["08-application-received", applicationReceivedEmail({ clientName: "Priya Shah", applicationId: "APP-0001", packageName: "Spark", submittedAt: new Date("2026-12-21T08:00:00.000Z") })],
  ["09-application-approved", applicationApprovedEmail({ clientName: "Priya Shah", applicationId: "APP-0001", packageName: "Spark" })],
  ["10-application-rejected", applicationRejectedEmail({ clientName: "Priya Shah", applicationId: "APP-0001", packageName: "Spark" })],
  ["11-subscription-activated", subscriptionActivatedEmail({ clientName: "Priya Shah", packageName: "Spark", status: "active" })],
  ["12-subscription-status", subscriptionStatusEmail({ clientName: "Priya Shah", packageName: "Spark", status: "paused" })],
  ["13-order-created", orderEmail({ kind: "created", clientName: "Priya Shah", orderId: "ORD-0001", serviceName: "Content Production", orderDate: new Date("2026-12-21T08:00:00.000Z"), amount: 11800, status: "submitted" })],
  ["14-order-updated", orderEmail({ kind: "updated", clientName: "Priya Shah", orderId: "ORD-0001", serviceName: "Content Production", orderDate: new Date("2026-12-21T08:00:00.000Z"), amount: 11800, status: "production" })],
  ["15-order-completed", orderEmail({ kind: "completed", clientName: "Priya Shah", orderId: "ORD-0001", serviceName: "Content Production", orderDate: new Date("2026-12-21T08:00:00.000Z"), amount: 11800, status: "completed" })],
  ["16-task-assigned", taskEmail({ kind: "assigned", recipientName: "Asha", taskId: "TSK-0001", title: "Launch film with a very long production title for wrapping checks", orderId: "ORD-0001", priority: "high", deadline: new Date("2026-12-28T08:00:00.000Z"), status: "assigned", nextAction: "Start production.", workspace: "employee" })],
  ["17-task-quality", taskEmail({ kind: "quality", recipientName: "Admin", taskId: "TSK-0001", title: "Launch film", status: "quality_check", nextAction: "Review the submitted work.", workspace: "admin" })],
  ["18-task-corrections", taskEmail({ kind: "corrections", recipientName: "Asha", taskId: "TSK-0001", title: "Launch film", status: "rejected", nextAction: "Resubmit the work.", workspace: "employee" })],
  ["19-deliverable-ready", deliverableEmail({ kind: "ready", recipientName: "Priya Shah", taskId: "TSK-0001", orderId: "ORD-0001", deliverableId: "DEL-0001", title: "Launch film", workspace: "client" })],
  ["20-payment-received", paymentEmail({ kind: "received", clientName: "Priya Shah", paymentId: "PAY-0001", orderId: "ORD-0001", total: 11800, received: 11800, outstanding: 0, paidAt: new Date("2026-12-21T08:00:00.000Z"), status: "paid" })],
  ["21-payment-partial", paymentEmail({ kind: "partial", clientName: "Priya Shah", paymentId: "PAY-0001", orderId: "ORD-0001", total: 11800, received: 5000, outstanding: 6800, paidAt: new Date("2026-12-21T08:00:00.000Z"), status: "partial" })],
  ["22-invoice", paymentEmail({ kind: "invoice", clientName: "Priya Shah", paymentId: "PAY-0001", orderId: "ORD-0001", total: 11800, received: 0, outstanding: 11800, status: "pending" })],
  ["23-contract-available", contractEmail({ kind: "available", clientName: "Priya Shah", contractId: "CON-0001", title: "Annual content agreement", date: new Date("2026-12-21T08:00:00.000Z"), status: "active" })],
  ["24-contract-ack", contractEmail({ kind: "acknowledgement_requested", clientName: "Priya Shah", contractId: "CON-0001", title: "Annual content agreement", date: new Date("2026-12-21T08:00:00.000Z"), status: "active" })],
  ["25-account-status", accountStatusEmail({ firstName: "Asha", status: "INACTIVE" })],
  ["26-generic", genericNotificationEmail({ recipientName: "Asha", title: "Workspace update", message: "A record in your workspace was updated.", actionUrl: "/admin" })],
  ["27-xss-escape", genericNotificationEmail({ recipientName: "<script>alert(1)</script>", title: "Escaping check", message: "Name <b>should not</b> render as HTML.", actionUrl: "/admin" })],
  ["28-missing-optional", employeeWelcomeEmail({ employeeId: "EMP-0001", organizationName: "urban nexus", activationUrl: "https://example.test/activate/token", expiresIn: "72 hours" })],
] as const;

const links: string[] = [];
for (const [slug, email] of samples) {
  fs.writeFileSync(path.join(outDir, `${slug}.html`), email.html);
  fs.writeFileSync(path.join(outDir, `${slug}.txt`), email.text);
  links.push(`<li><a href="./${slug}.html">${email.subject}</a> · <a href="./${slug}.txt">plain text</a></li>`);
}

fs.writeFileSync(path.join(outDir, "index.html"), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>Content Club email previews</title></head><body><h1>Content Club email previews</h1><p>${EMAIL_TEMPLATE_INVENTORY.length} inventoried events. Fictional preview data only.</p><ol>${links.join("")}</ol></body></html>`);
console.log(JSON.stringify({ ok: true, outDir, previews: samples.length, inventory: EMAIL_TEMPLATE_INVENTORY.length }));
