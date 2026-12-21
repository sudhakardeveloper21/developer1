import { portalUrl } from "./brand.js";
import {
  greeting,
  infoTable,
  otpDisplay,
  paragraph,
  primaryButton,
  secondaryLink,
  sectionHeading,
  securityNotice,
  statusIndicator,
  textFooter,
  textInfo,
} from "./components.js";
import { firstName, formatEmailDate, formatInr } from "./escape.js";
import { renderEmailLayout, type RenderedEmail } from "./layout.js";

function wrap(subject: string, title: string, bodyHtml: string, text: string, preheader?: string): RenderedEmail {
  return {
    subject,
    html: renderEmailLayout({ title, preheader, bodyHtml }),
    text: `${text.trim()}\n${textFooter()}`,
  };
}

export function loginOtpEmail(input: { firstName?: string; code: string; expiresIn: string }): RenderedEmail {
  const name = firstName(input.firstName);
  return wrap(
    "Your Content Club verification code",
    "Verify your identity",
    `${sectionHeading("Verify your identity")}
     ${greeting(name)}
     ${paragraph("Use the verification code below to securely sign in to your Content Club workspace.")}
     ${otpDisplay(input.code)}
     ${paragraph(`This code expires in ${input.expiresIn}.`)}
     ${securityNotice("For your security, never share this verification code with anyone. If you did not request this code, you can safely ignore this email.")}`,
    `Hi ${name},\n\nUse the verification code below to securely sign in to your Content Club workspace.\n\n${input.code}\n\nThis code expires in ${input.expiresIn}.\n\nFor your security, never share this verification code with anyone. If you did not request this code, you can safely ignore this email.\n\nBest regards,\nThe Content Club Team`,
    "Your Content Club verification code",
  );
}

export function passwordResetOtpEmail(input: { firstName?: string; code: string; expiresIn: string }): RenderedEmail {
  const name = firstName(input.firstName);
  return wrap(
    "Reset your Content Club password",
    "Reset your password",
    `${sectionHeading("Reset your password")}
     ${greeting(name)}
     ${paragraph("Use the verification code below to continue resetting your Content Club password.")}
     ${otpDisplay(input.code)}
     ${paragraph(`This code expires in ${input.expiresIn}.`)}
     ${securityNotice("If you did not request a password reset, you can ignore this email. Your password will stay the same.")}`,
    `Hi ${name},\n\nUse this verification code to continue resetting your Content Club password:\n${input.code}\n\nThis code expires in ${input.expiresIn}.\n\nIf you did not request a password reset, you can ignore this email.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function employeeWelcomeEmail(input: {
  firstName?: string;
  employeeId: string;
  department?: string;
  jobRole?: string;
  organizationName: string;
  activationUrl: string;
  expiresIn: string;
}): RenderedEmail {
  const name = firstName(input.firstName);
  return wrap(
    "Welcome to Content Club — Activate your employee account",
    "Welcome to the team!",
    `${sectionHeading("Welcome to the team!")}
     ${greeting(name)}
     ${paragraph("Your Content Club employee account is ready. Activate it to access assigned work, orders and your workspace.")}
     ${infoTable([
       { label: "Employee ID", value: input.employeeId },
       { label: "Department", value: input.department || "To be assigned" },
       { label: "Job designation", value: input.jobRole || "To be assigned" },
       { label: "Organization", value: input.organizationName },
     ])}
     ${primaryButton("Activate My Account", input.activationUrl)}
     ${paragraph(`This activation link expires in ${input.expiresIn} and can be used once.`)}
     ${secondaryLink("Open the activation page", input.activationUrl)}
     ${securityNotice("This email does not contain a password. Create your own password during activation.")}`,
    `Hi ${name},\n\nWelcome to the team.\n\nEmployee ID: ${input.employeeId}\nDepartment: ${input.department || "To be assigned"}\nJob designation: ${input.jobRole || "To be assigned"}\nOrganization: ${input.organizationName}\n\nActivate your account: ${input.activationUrl}\nThis link expires in ${input.expiresIn} and can be used once.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function clientWelcomeEmail(input: {
  clientName: string;
  clientId: string;
  companyName?: string;
  packageName?: string;
  activationUrl: string;
  expiresIn: string;
}): RenderedEmail {
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    "Welcome to Content Club — Your workspace is ready",
    "Your Content Club journey starts here",
    `${sectionHeading("Your Content Club journey starts here")}
     ${greeting(name)}
     ${paragraph("Your Content Club workspace is ready. Activate your account to manage orders, submit tasks, track progress, review deliverables and access your account information.")}
     ${infoTable([
       { label: "Client reference", value: input.clientId },
       { label: "Company", value: input.companyName || "" },
       { label: "Selected package", value: input.packageName || "" },
     ])}
     ${primaryButton("Activate My Account", input.activationUrl)}
     ${paragraph(`This activation link expires in ${input.expiresIn} and can be used once.`)}
     ${secondaryLink("Open the activation page", input.activationUrl)}`,
    `Hi ${name},\n\nYour Content Club workspace is ready.\n\nClient reference: ${input.clientId}\nCompany: ${input.companyName || "—"}\nPackage: ${input.packageName || "—"}\n\nActivate your account: ${input.activationUrl}\nThis link expires in ${input.expiresIn}.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function adminWelcomeEmail(input: { firstName?: string; activationUrl: string; expiresIn: string }): RenderedEmail {
  const name = firstName(input.firstName);
  return wrap(
    "Welcome to Content Club — Activate your administrator account",
    "Activate your administrator account",
    `${sectionHeading("Activate your administrator account")}
     ${greeting(name)}
     ${paragraph("An administrator account has been created for you. Activate it to access the Content Club workspace.")}
     ${primaryButton("Activate My Account", input.activationUrl)}
     ${paragraph(`This activation link expires in ${input.expiresIn} and can be used once.`)}`,
    `Hi ${name},\n\nActivate your administrator account: ${input.activationUrl}\nThis link expires in ${input.expiresIn}.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function passwordResetLinkEmail(input: { firstName?: string; resetUrl: string; expiresIn: string }): RenderedEmail {
  const name = firstName(input.firstName);
  return wrap(
    "Reset your Content Club password",
    "Reset your password",
    `${sectionHeading("Reset your password")}
     ${greeting(name)}
     ${paragraph("A password change was requested for your Content Club account.")}
     ${primaryButton("Reset My Password", input.resetUrl)}
     ${paragraph(`This reset link expires in ${input.expiresIn} and can be used once.`)}
     ${securityNotice("If you did not request this, you can ignore this email. Your password will stay the same.")}`,
    `Hi ${name},\n\nA password change was requested for your Content Club account.\nReset your password: ${input.resetUrl}\nThis link expires in ${input.expiresIn}.\n\nIf you did not request this, ignore this email.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function passwordChangedEmail(input: { firstName?: string; changedAt?: Date }): RenderedEmail {
  const name = firstName(input.firstName);
  const when = formatEmailDate(input.changedAt || new Date());
  return wrap(
    "Your Content Club password has been updated",
    "Your password has been updated",
    `${sectionHeading("Your password has been updated")}
     ${greeting(name)}
     ${paragraph("Your Content Club password was changed successfully.")}
     ${infoTable([{ label: "Date and time", value: when }])}
     ${securityNotice("If you did not make this change, contact support immediately and reset your password.")}`,
    `Hi ${name},\n\nYour Content Club password was changed successfully on ${when}.\n\nIf you did not make this change, contact support immediately.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function applicationReceivedEmail(input: { clientName: string; applicationId: string; packageName: string; submittedAt?: Date }): RenderedEmail {
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    "Subscription application received — Content Club",
    "Application received",
    `${sectionHeading("Application received")}
     ${greeting(name)}
     ${paragraph("Thank you for choosing Content Club by Urban Nexus. We have received your subscription request and will review it shortly.")}
     ${statusIndicator("Received")}
     ${infoTable([
       { label: "Application ID", value: input.applicationId },
       { label: "Package", value: input.packageName },
       { label: "Application date", value: formatEmailDate(input.submittedAt || new Date()) },
       { label: "Current status", value: "Received" },
     ])}
     ${paragraph("No payment is required now. Our team will contact you with the next steps.")}`,
    `Hi ${name},\n\nWe received your subscription request.\nApplication ID: ${input.applicationId}\nPackage: ${input.packageName}\nStatus: Received\n\nNo payment is required now.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function applicationApprovedEmail(input: { clientName: string; applicationId: string; packageName: string }): RenderedEmail {
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    "Your Content Club application was approved",
    "Application approved",
    `${sectionHeading("Application approved")}
     ${greeting(name)}
     ${paragraph("Your subscription application has been approved.")}
     ${statusIndicator("Approved")}
     ${infoTable([
       { label: "Application ID", value: input.applicationId },
       { label: "Package", value: input.packageName },
       { label: "Current status", value: "Approved" },
     ])}
     ${paragraph("If your account still needs activation, you will receive a separate activation email.")}`,
    `Hi ${name},\n\nYour application ${input.applicationId} for ${input.packageName} was approved.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function applicationRejectedEmail(input: { clientName: string; applicationId: string; packageName: string }): RenderedEmail {
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    "Update on your Content Club application",
    "Application update",
    `${sectionHeading("Application update")}
     ${greeting(name)}
     ${paragraph("Thank you for your interest in Content Club. We are unable to approve this application at this time.")}
     ${statusIndicator("Not approved")}
     ${infoTable([
       { label: "Application ID", value: input.applicationId },
       { label: "Package", value: input.packageName },
       { label: "Current status", value: "Rejected" },
     ])}
     ${paragraph("You can contact the studio if you would like to discuss another package.")}`,
    `Hi ${name},\n\nYour application ${input.applicationId} for ${input.packageName} was not approved.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function subscriptionActivatedEmail(input: { clientName: string; packageName: string; status: string }): RenderedEmail {
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    "Your Content Club subscription is active",
    "Subscription activated",
    `${sectionHeading("Subscription activated")}
     ${greeting(name)}
     ${paragraph("Your Content Club subscription is now active.")}
     ${statusIndicator(input.status)}
     ${infoTable([{ label: "Package", value: input.packageName }, { label: "Current status", value: input.status }])}
     ${primaryButton("Open workspace", portalUrl("/login"))}`,
    `Hi ${name},\n\nYour ${input.packageName} subscription is ${input.status}.\nOpen: ${portalUrl("/login")}\n\nBest regards,\nThe Content Club Team`,
  );
}

export function subscriptionStatusEmail(input: { clientName: string; packageName: string; status: string }): RenderedEmail {
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    "Your Content Club subscription status was updated",
    "Subscription status updated",
    `${sectionHeading("Subscription status updated")}
     ${greeting(name)}
     ${statusIndicator(input.status)}
     ${infoTable([{ label: "Package", value: input.packageName }, { label: "Current status", value: input.status }])}
     ${primaryButton("Open workspace", portalUrl("/login"))}`,
    `Hi ${name},\n\nYour ${input.packageName} subscription status is now ${input.status}.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function orderEmail(input: {
  kind: "created" | "confirmed" | "updated" | "completed";
  clientName: string;
  orderId: string;
  serviceName: string;
  orderDate?: Date | string | null;
  amount?: number | string | null;
  status: string;
  workspace?: "client" | "admin";
}): RenderedEmail {
  const titles = {
    created: "Order created",
    confirmed: "Order confirmed",
    updated: "Order status updated",
    completed: "Order completed",
  };
  const subjects = {
    created: `Order ${input.orderId} created — Content Club`,
    confirmed: `Order ${input.orderId} confirmed — Content Club`,
    updated: `Order ${input.orderId} updated — Content Club`,
    completed: `Order ${input.orderId} completed — Content Club`,
  };
  const name = firstName(input.clientName, input.clientName || "there");
  const href = portalUrl(`/${input.workspace || "client"}/orders/${input.orderId}`);
  return wrap(
    subjects[input.kind],
    titles[input.kind],
    `${sectionHeading(titles[input.kind])}
     ${greeting(name)}
     ${statusIndicator(input.status)}
     ${infoTable([
       { label: "Order ID", value: input.orderId },
       { label: "Service", value: input.serviceName },
       { label: "Order date", value: formatEmailDate(input.orderDate) },
       { label: "Amount", value: input.amount == null || input.amount === "" ? "" : formatInr(input.amount) },
       { label: "Current status", value: input.status },
     ])}
     ${primaryButton("View Order", href)}`,
    `Hi ${name},\n\n${titles[input.kind]}\nOrder ID: ${input.orderId}\nService: ${input.serviceName}\nStatus: ${input.status}\nView order: ${href}\n\nBest regards,\nThe Content Club Team`,
  );
}

export function taskEmail(input: {
  kind: "received" | "assigned" | "updated" | "deadline" | "quality" | "corrections" | "submitted_to_client" | "approved" | "completed";
  recipientName: string;
  taskId: string;
  title: string;
  orderId?: string;
  counterpartName?: string;
  priority?: string;
  deadline?: Date | string | null;
  status: string;
  nextAction: string;
  workspace: "admin" | "employee" | "client";
}): RenderedEmail {
  const headings = {
    received: "New task received",
    assigned: "Task assigned to you",
    updated: "Task status updated",
    deadline: "Task deadline reminder",
    quality: "Task submitted for quality check",
    corrections: "Task corrections requested",
    submitted_to_client: "Task submitted for your review",
    approved: "Client approval received",
    completed: "Task completed",
  };
  const name = firstName(input.recipientName, input.recipientName || "there");
  const href = portalUrl(`/${input.workspace}/tasks/${input.taskId}`);
  return wrap(
    `${headings[input.kind]} — ${input.taskId}`,
    headings[input.kind],
    `${sectionHeading(headings[input.kind])}
     ${greeting(name)}
     ${statusIndicator(input.status)}
     ${infoTable([
       { label: "Task ID", value: input.taskId },
       { label: "Title", value: input.title },
       { label: "Order", value: input.orderId || "" },
       { label: "Related contact", value: input.counterpartName || "" },
       { label: "Priority", value: input.priority || "" },
       { label: "Deadline", value: input.deadline ? formatEmailDate(input.deadline) : "" },
       { label: "Current status", value: input.status },
       { label: "Next action", value: input.nextAction },
     ])}
     ${primaryButton("View Task", href)}`,
    `Hi ${name},\n\n${headings[input.kind]}\n${textInfo([
      { label: "Task ID", value: input.taskId },
      { label: "Title", value: input.title },
      { label: "Order", value: input.orderId || "" },
      { label: "Status", value: input.status },
      { label: "Next action", value: input.nextAction },
    ])}\nView task: ${href}\n\nBest regards,\nThe Content Club Team`,
  );
}

export function deliverableEmail(input: {
  kind: "ready" | "approval_requested" | "approved" | "completed";
  recipientName: string;
  taskId?: string;
  orderId?: string;
  deliverableId?: string;
  title: string;
  workspace: "admin" | "employee" | "client";
}): RenderedEmail {
  const headings = {
    ready: "Deliverable ready for review",
    approval_requested: "Client approval requested",
    approved: "Deliverable approved",
    completed: "Task completion confirmation",
  };
  const name = firstName(input.recipientName, input.recipientName || "there");
  const href = input.taskId ? portalUrl(`/${input.workspace}/tasks/${input.taskId}`) : portalUrl(`/${input.workspace}/deliverables`);
  return wrap(
    `${headings[input.kind]} — Content Club`,
    headings[input.kind],
    `${sectionHeading(headings[input.kind])}
     ${greeting(name)}
     ${paragraph("A deliverable is available in your Content Club workspace. Sign in to review it.")}
     ${infoTable([
       { label: "Deliverable", value: input.deliverableId || input.title },
       { label: "Task", value: input.taskId || "" },
       { label: "Order", value: input.orderId || "" },
       { label: "Title", value: input.title },
     ])}
     ${primaryButton("Review Deliverable", href)}`,
    `Hi ${name},\n\n${headings[input.kind]}\n${input.title}\nReview: ${href}\n\nBest regards,\nThe Content Club Team`,
  );
}

export function paymentEmail(input: {
  kind: "received" | "partial" | "reminder" | "outstanding" | "invoice";
  clientName: string;
  paymentId: string;
  orderId?: string;
  total: number | string;
  received: number | string;
  outstanding: number | string;
  paidAt?: Date | string | null;
  status: string;
}): RenderedEmail {
  const headings = {
    received: "Payment received",
    partial: "Partial payment received",
    reminder: "Payment reminder",
    outstanding: "Outstanding balance",
    invoice: "Invoice generated",
  };
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    `${headings[input.kind]} — ${input.paymentId}`,
    headings[input.kind],
    `${sectionHeading(headings[input.kind])}
     ${greeting(name)}
     ${statusIndicator(input.status)}
     ${infoTable([
       { label: "Reference", value: input.paymentId },
       { label: "Order", value: input.orderId || "" },
       { label: "Total amount", value: formatInr(input.total) },
       { label: "Amount received", value: formatInr(input.received) },
       { label: "Outstanding amount", value: formatInr(input.outstanding) },
       { label: "Payment date", value: input.paidAt ? formatEmailDate(input.paidAt) : "" },
       { label: "Payment status", value: input.status },
     ])}
     ${primaryButton("View payments", portalUrl("/client/payments"))}`,
    `Hi ${name},\n\n${headings[input.kind]}\nReference: ${input.paymentId}\nTotal: ${formatInr(input.total)}\nReceived: ${formatInr(input.received)}\nOutstanding: ${formatInr(input.outstanding)}\nStatus: ${input.status}\n\nBest regards,\nThe Content Club Team`,
  );
}

export function contractEmail(input: {
  kind: "available" | "acknowledgement_requested" | "acknowledged";
  clientName: string;
  contractId: string;
  title: string;
  date?: Date | string | null;
  status: string;
}): RenderedEmail {
  const headings = {
    available: "Contract available",
    acknowledgement_requested: "Contract acknowledgement requested",
    acknowledged: "Contract acknowledgement confirmed",
  };
  const name = firstName(input.clientName, input.clientName || "there");
  return wrap(
    `${headings[input.kind]} — ${input.contractId}`,
    headings[input.kind],
    `${sectionHeading(headings[input.kind])}
     ${greeting(name)}
     ${statusIndicator(input.status)}
     ${infoTable([
       { label: "Contract reference", value: input.contractId },
       { label: "Title", value: input.title },
       { label: "Date", value: formatEmailDate(input.date || new Date()) },
       { label: "Current status", value: input.status },
     ])}
     ${primaryButton("View Contract", portalUrl("/client/contracts"))}`,
    `Hi ${name},\n\n${headings[input.kind]}\nContract: ${input.contractId}\nTitle: ${input.title}\nStatus: ${input.status}\nView: ${portalUrl("/client/contracts")}\n\nBest regards,\nThe Content Club Team`,
  );
}

export function accountStatusEmail(input: { firstName?: string; status: string }): RenderedEmail {
  const name = firstName(input.firstName);
  return wrap(
    "Your Content Club account status was updated",
    "Account status updated",
    `${sectionHeading("Account status updated")}
     ${greeting(name)}
     ${paragraph("The status of your Content Club account has changed.")}
     ${statusIndicator(input.status)}
     ${securityNotice("If you did not expect this change, contact support through your Content Club workspace.")}`,
    `Hi ${name},\n\nYour Content Club account status is now ${input.status}.\n\nBest regards,\nThe Content Club Team`,
  );
}

export function genericNotificationEmail(input: { recipientName?: string; title: string; message: string; actionUrl?: string }): RenderedEmail {
  const name = firstName(input.recipientName);
  const href = input.actionUrl ? (input.actionUrl.startsWith("http") ? input.actionUrl : portalUrl(input.actionUrl)) : "";
  return wrap(
    input.title,
    input.title,
    `${sectionHeading(input.title)}
     ${greeting(name)}
     ${paragraph(input.message)}
     ${href ? primaryButton("Open Content Club", href) : ""}`,
    `Hi ${name},\n\n${input.message}${href ? `\n\nOpen: ${href}` : ""}\n\nBest regards,\nThe Content Club Team`,
  );
}

export const EMAIL_TEMPLATE_INVENTORY = [
  { event: "Login OTP", template: "loginOtpEmail", subject: "Your Content Club verification code" },
  { event: "Password recovery OTP", template: "passwordResetOtpEmail", subject: "Reset your Content Club password" },
  { event: "Employee welcome and activation", template: "employeeWelcomeEmail", subject: "Welcome to Content Club — Activate your employee account" },
  { event: "Client welcome and activation", template: "clientWelcomeEmail", subject: "Welcome to Content Club — Your workspace is ready" },
  { event: "Administrator activation", template: "adminWelcomeEmail", subject: "Welcome to Content Club — Activate your administrator account" },
  { event: "Password change link", template: "passwordResetLinkEmail", subject: "Reset your Content Club password" },
  { event: "Password changed confirmation", template: "passwordChangedEmail", subject: "Your Content Club password has been updated" },
  { event: "Subscription application received", template: "applicationReceivedEmail", subject: "Subscription application received — Content Club" },
  { event: "Application approved", template: "applicationApprovedEmail", subject: "Your Content Club application was approved" },
  { event: "Application rejected", template: "applicationRejectedEmail", subject: "Update on your Content Club application" },
  { event: "Subscription activated", template: "subscriptionActivatedEmail", subject: "Your Content Club subscription is active" },
  { event: "Subscription status updated", template: "subscriptionStatusEmail", subject: "Your Content Club subscription status was updated" },
  { event: "Order created", template: "orderEmail", subject: "Order created — Content Club" },
  { event: "Order confirmed", template: "orderEmail", subject: "Order confirmed — Content Club" },
  { event: "Order status updated", template: "orderEmail", subject: "Order updated — Content Club" },
  { event: "Order completed", template: "orderEmail", subject: "Order completed — Content Club" },
  { event: "New task received", template: "taskEmail", subject: "New task received" },
  { event: "Task assigned to employee", template: "taskEmail", subject: "Task assigned to you" },
  { event: "Task status updated", template: "taskEmail", subject: "Task status updated" },
  { event: "Task deadline reminder", template: "taskEmail", subject: "Task deadline reminder" },
  { event: "Task submitted for quality check", template: "taskEmail", subject: "Task submitted for quality check" },
  { event: "Task corrections requested", template: "taskEmail", subject: "Task corrections requested" },
  { event: "Task submitted to client", template: "taskEmail", subject: "Task submitted for your review" },
  { event: "Client approval received", template: "taskEmail", subject: "Client approval received" },
  { event: "Task completed", template: "taskEmail", subject: "Task completed" },
  { event: "Deliverable ready for review", template: "deliverableEmail", subject: "Deliverable ready for review — Content Club" },
  { event: "Client approval requested", template: "deliverableEmail", subject: "Client approval requested — Content Club" },
  { event: "Deliverable approved", template: "deliverableEmail", subject: "Deliverable approved — Content Club" },
  { event: "Task completion confirmation", template: "deliverableEmail", subject: "Task completion confirmation — Content Club" },
  { event: "Payment received", template: "paymentEmail", subject: "Payment received" },
  { event: "Partial payment received", template: "paymentEmail", subject: "Partial payment received" },
  { event: "Payment reminder", template: "paymentEmail", subject: "Payment reminder" },
  { event: "Outstanding balance notification", template: "paymentEmail", subject: "Outstanding balance" },
  { event: "Invoice generated", template: "paymentEmail", subject: "Invoice generated" },
  { event: "Contract available", template: "contractEmail", subject: "Contract available" },
  { event: "Contract acknowledgement requested", template: "contractEmail", subject: "Contract acknowledgement requested" },
  { event: "Contract acknowledgement confirmed", template: "contractEmail", subject: "Contract acknowledgement confirmed" },
  { event: "Account status change", template: "accountStatusEmail", subject: "Your Content Club account status was updated" },
  { event: "General system notification", template: "genericNotificationEmail", subject: "Dynamic notification title" },
] as const;
