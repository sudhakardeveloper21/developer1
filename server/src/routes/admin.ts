import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireCsrf, requirePermission, requireRole } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { requireOrganizationId } from "../services/org.js";
import { approveApplication, hashToken, sendActivationEmail } from "../services/subscriptions.js";
import { sendRenderedMail } from "../services/mail.js";
import {
  accountStatusEmail,
  adminWelcomeEmail,
  applicationApprovedEmail,
  applicationReceivedEmail,
  applicationRejectedEmail,
  subscriptionActivatedEmail,
  clientWelcomeEmail,
  contractEmail,
  deliverableEmail,
  employeeWelcomeEmail,
  orderEmail,
  paymentEmail,
} from "../email/templates.js";
import { nextPublicId } from "../services/ids.js";
import { logActivity } from "../services/activity.js";
import { notifyUser } from "../services/notify.js";
import { permittedOrderStages } from "../services/workflow.js";
import { classifyUpload, upload } from "../services/files.js";
import { adminReport } from "../services/reports.js";
import { csvBytes, pdfBytes } from "../reports/export.js";
import { hashPassword } from "../auth/passwords.js";
import { env } from "../config/env.js";
import type { Prisma } from "@prisma/client";
import { organizationAnalytics } from "../services/analytics.js";
import { listAssignableEmployees, listAssignableQaAdmins, requireAssignableEmployee, requireAssignableQaAdmin } from "../services/assignableEmployees.js";
import { assignTask, approveAndSubmitToClient, rejectQuality } from "../services/taskActions.js";
import { publicUserSelect } from "../auth/publicUser.js";
import { canAdminTransition } from "../services/taskWorkflow.js";
import { saveTaskUploads, uploadedFiles } from "../services/taskFiles.js";
import { ensureProducerOrderTasks } from "../services/employeeWork.js";
import { clientRevisionLimit } from "../services/revisions.js";
import { resolveEmployeeAssignment } from "../services/orgStructure.js";
export const adminRouter = Router();
adminRouter.use(requireAuth);
adminRouter.use(requireRole("SUPER_ADMIN"));

function orgOf(req: Parameters<typeof currentUser>[0]) {
  return requireOrganizationId(currentUser(req));
}

adminRouter.get("/summary", requirePermission("client.manage"), async (req, res) => {
  const organizationId = orgOf(req);
  const [clients, orders, tasks, payments, applications] = await Promise.all([
    prisma.clientProfile.count({ where: { organizationId, accountStatus: { not: "deleted" } } }),
    prisma.order.count({ where: { organizationId } }),
    prisma.task.count({ where: { organizationId } }),
    prisma.paymentRecord.findMany({ where: { organizationId } }),
    prisma.subscriptionApplication.count({ where: { organizationId, status: "new" } }),
  ]);
  res.json({
    clients,
    orders,
    tasks,
    newRequests: applications,
    received: payments.reduce((sum, row) => sum + Number(row.amountReceived), 0),
    outstanding: payments.reduce((sum, row) => sum + Math.max(Number(row.amount) - Number(row.amountReceived), 0), 0),
  });
});

adminRouter.get("/analytics", requirePermission("client.manage"), async (req, res) => {
  const user = currentUser(req);
  const organizationId = orgOf(req);
  res.json(await organizationAnalytics(organizationId, req.query as Record<string, string>));
});

adminRouter.get("/subscription-requests", requirePermission("client.manage"), async (req, res) => {
  const rows = await prisma.subscriptionApplication.findMany({
    where: { organizationId: orgOf(req) },
    include: { package: true, client: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ rows });
});

adminRouter.get("/subscription-requests/:id", requirePermission("client.manage"), async (req, res) => {
  const row = await prisma.subscriptionApplication.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { package: true, service: true, lead: true, client: true, subscription: true },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/subscription-requests/:id/action", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const application = await prisma.subscriptionApplication.findFirst({
      where: { publicId: param(req, "id"), organizationId: orgOf(req) },
      include: { package: true },
    });
    if (!application) throw new Error("Not found.");
    const body = z.object({
      action: z.enum(["note", "approve", "reject", "request_info", "resend", "retry_email"]),
      adminNotes: z.string().optional(),
      status: z.string().optional(),
      validityDays: z.number().optional(),
    }).parse(req.body);
    if (body.action === "note" || body.action === "request_info") {
      await prisma.subscriptionApplication.update({
        where: { id: application.id },
        data: {
          adminNotes: body.adminNotes ?? application.adminNotes,
          status: body.action === "request_info" ? "on_hold" : (body.status || application.status),
        },
      });
      res.json({ ok: true });
      return;
    }
    if (body.action === "reject") {
      await prisma.subscriptionApplication.update({ where: { id: application.id }, data: { status: "rejected", adminNotes: body.adminNotes || application.adminNotes } });
      await sendRenderedMail(application.email, applicationRejectedEmail({
        clientName: application.fullName,
        applicationId: application.publicId,
        packageName: application.package?.name || "Selected package",
      }));
      res.json({ ok: true });
      return;
    }
    if (body.action === "retry_email") {
      const mail = await sendRenderedMail(application.email, applicationReceivedEmail({
        clientName: application.fullName,
        applicationId: application.publicId,
        packageName: application.package?.name || "Selected package",
        submittedAt: application.createdAt,
      }));
      await prisma.subscriptionApplication.update({
        where: { id: application.id },
        data: { confirmationEmailStatus: mail.status, confirmationEmailError: mail.error.slice(0, 191) },
      });
      res.json({ status: mail.status, error: mail.error });
      return;
    }
    if (body.action === "resend") {
      if (!application.clientId) throw new Error("Approve the application before resending activation.");
      const client = await prisma.clientProfile.findUnique({ where: { id: application.clientId } });
      if (!client) throw new Error("Client not found.");
      const token = crypto.randomBytes(32).toString("hex");
      await prisma.accountInvitation.create({
        data: { userId: client.userId, tokenHash: hashToken(token), purpose: "client", invitedById: user.id, expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000) },
      });
      const mail = await sendActivationEmail(application.email, application.publicId, token);
      res.json({ ok: true, emailStatus: mail.status, activationPath: mail.status === "skipped_demo" && process.env.NODE_ENV !== "production" ? `/activate/${token}` : undefined });
      return;
    }
    const result = await approveApplication(application.publicId, user.id, body.validityDays || 30);
    if (!result.alreadyApproved) {
      await sendRenderedMail(application.email, applicationApprovedEmail({
        clientName: application.fullName,
        applicationId: application.publicId,
        packageName: application.package?.name || "Selected package",
      }));
    }
    if (result.token) {
      const mail = await sendActivationEmail(result.application.email, result.application.publicId, result.token);
      res.json({ ok: true, emailStatus: mail.status, activationPath: mail.status === "skipped_demo" && process.env.NODE_ENV !== "production" ? `/activate/${result.token}` : undefined });
      return;
    }
    if (!result.alreadyApproved) {
      await sendRenderedMail(application.email, subscriptionActivatedEmail({
        clientName: application.fullName,
        packageName: application.package?.name || "Selected package",
        status: "active",
      }));
    }
    res.json({ ok: true, alreadyApproved: result.alreadyApproved });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Action failed." });
  }
});

adminRouter.get("/subscriptions", requirePermission("client.manage"), async (req, res) => {
  const rows = await prisma.subscription.findMany({
    where: { organizationId: orgOf(req) },
    include: { client: true, package: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ rows });
});

adminRouter.get("/subscriptions/:id", requirePermission("client.manage"), async (req, res) => {
  const row = await prisma.subscription.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { client: true, package: true, payments: true, orders: { orderBy: { createdAt: "desc" } } },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.get("/leads", requirePermission("client.manage"), async (req, res) => {
  res.json({ rows: await prisma.lead.findMany({ where: { organizationId: orgOf(req) }, orderBy: { createdAt: "desc" } }) });
});

adminRouter.get("/leads/:id", requirePermission("client.manage"), async (req, res) => {
  const row = await prisma.lead.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/leads", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const user = currentUser(req);
  const body = z.object({ name: z.string().min(2), email: z.string().optional(), phone: z.string().optional(), company: z.string().optional(), notes: z.string().optional() }).parse(req.body);
  const lead = await prisma.lead.create({
    data: { publicId: await nextPublicId("LED"), organizationId: orgOf(req), name: body.name, email: body.email || "", phone: body.phone || "", company: body.company || "", notes: body.notes || "", createdById: user.id, source: "admin" },
  });
  await logActivity({ organizationId: orgOf(req), actorId: user.id, event: "lead_created", message: lead.publicId });
  res.status(201).json(lead);
});

adminRouter.post("/leads/:id", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const body = z.object({ status: z.string().optional(), notes: z.string().optional(), name: z.string().optional() }).parse(req.body);
  const lead = await prisma.lead.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!lead) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json(await prisma.lead.update({ where: { id: lead.id }, data: body }));
});

adminRouter.get("/clients", requirePermission("client.manage"), async (req, res) => {
  const rows = await prisma.clientProfile.findMany({ where: { organizationId: orgOf(req) }, include: { user: { select: publicUserSelect } }, orderBy: { companyName: "asc" } });
  res.json({ rows });
});

adminRouter.get("/clients/:id", requirePermission("client.manage"), async (req, res) => {
  const row = await prisma.clientProfile.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { user: { select: publicUserSelect }, subscriptions: true, orders: true, payments: true, contracts: true },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/clients", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const body = z.object({ email: z.string().email(), fullName: z.string().min(2), companyName: z.string().min(1), phone: z.string().optional() }).parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing) throw new Error("An account with this email already exists.");
    const [firstName, ...rest] = body.fullName.split(" ");
    const created = await prisma.user.create({
      data: { email: body.email.toLowerCase(), firstName, lastName: rest.join(" "), phone: body.phone || "", role: "CLIENT", accountStatus: "PENDING", isActive: false },
    });
    const client = await prisma.clientProfile.create({
      data: { userId: created.id, organizationId: orgOf(req), publicId: await nextPublicId("CLT"), companyName: body.companyName, address: "", billingAddress: "", notes: "" },
    });
    const token = crypto.randomBytes(32).toString("hex");
    await prisma.accountInvitation.create({
      data: { userId: created.id, tokenHash: hashToken(token), purpose: "client", invitedById: user.id, expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000) },
    });
    await sendRenderedMail(created.email, clientWelcomeEmail({
      clientName: body.fullName,
      clientId: client.publicId,
      companyName: body.companyName,
      activationUrl: `${env.appUrl}/activate/${token}`,
      expiresIn: "72 hours",
    }));
    await logActivity({ organizationId: orgOf(req), actorId: user.id, event: "client_created", message: client.publicId });
    res.status(201).json(client);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.post("/clients/:id", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const client = await prisma.clientProfile.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!client) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  if (client.accountStatus === "deleted") {
    res.status(400).json({ error: "This client is deleted." });
    return;
  }
  const body = z.object({ companyName: z.string().optional(), industry: z.string().optional(), notes: z.string().optional(), gstNumber: z.string().optional(), city: z.string().optional() }).parse(req.body);
  res.json(await prisma.clientProfile.update({ where: { id: client.id }, data: body }));
});

adminRouter.get("/departments", requirePermission("employee.manage"), async (req, res) => {
  const rows = await prisma.department.findMany({
    where: { organizationId: orgOf(req) },
    include: { _count: { select: { jobRoles: true, employees: true } } },
    orderBy: { name: "asc" },
  });
  res.json({
    rows: rows.map((row) => ({
      ...row,
      jobRoleCount: row._count.jobRoles,
      employeeCount: row._count.employees,
    })),
  });
});

adminRouter.post("/departments", requirePermission("employee.manage"), requireCsrf, async (req, res) => {
  try {
    const body = z.object({ name: z.string().min(2), description: z.string().optional(), status: z.enum(["active", "inactive"]).optional() }).parse(req.body);
    const created = await prisma.department.create({
      data: { publicId: await nextPublicId("DEP"), organizationId: orgOf(req), name: body.name.trim(), description: body.description || "", status: body.status || "active" },
    });
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.get("/departments/:id", requirePermission("employee.manage"), async (req, res) => {
  const row = await prisma.department.findFirst({
    where: { id: param(req, "id"), organizationId: orgOf(req) },
    include: { jobRoles: { orderBy: { name: "asc" } }, _count: { select: { employees: true } } },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row: { ...row, employeeCount: row._count.employees } });
});

adminRouter.post("/departments/:id", requirePermission("employee.manage"), requireCsrf, async (req, res) => {
  try {
    const department = await prisma.department.findFirst({ where: { id: param(req, "id"), organizationId: orgOf(req) } });
    if (!department) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const body = z.object({ name: z.string().min(2).optional(), description: z.string().optional(), status: z.enum(["active", "inactive"]).optional() }).parse(req.body);
    const updated = await prisma.department.update({
      where: { id: department.id },
      data: {
        name: body.name?.trim() || department.name,
        description: body.description ?? department.description,
        status: body.status || department.status,
      },
    });
    if (body.name && body.name.trim() !== department.name) {
      await prisma.employeeProfile.updateMany({ where: { departmentId: department.id }, data: { department: updated.name } });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.get("/job-roles", requirePermission("employee.manage"), async (req, res) => {
  const departmentId = typeof req.query.departmentId === "string" ? req.query.departmentId : "";
  const rows = await prisma.jobRole.findMany({
    where: { organizationId: orgOf(req), ...(departmentId ? { departmentId } : {}) },
    include: { department: true, _count: { select: { employees: true } } },
    orderBy: { name: "asc" },
  });
  res.json({
    rows: rows.map((row) => ({
      ...row,
      departmentName: row.department.name,
      employeeCount: row._count.employees,
    })),
  });
});

adminRouter.post("/job-roles", requirePermission("employee.manage"), requireCsrf, async (req, res) => {
  try {
    const body = z.object({ departmentId: z.string().min(1), name: z.string().min(2), description: z.string().optional(), status: z.enum(["active", "inactive"]).optional() }).parse(req.body);
    const department = await prisma.department.findFirst({ where: { id: body.departmentId, organizationId: orgOf(req) } });
    if (!department) throw new Error("Select a department in this organization.");
    const created = await prisma.jobRole.create({
      data: {
        publicId: await nextPublicId("ROLE"),
        organizationId: orgOf(req),
        departmentId: department.id,
        name: body.name.trim(),
        description: body.description || "",
        status: body.status || "active",
      },
    });
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.get("/job-roles/:id", requirePermission("employee.manage"), async (req, res) => {
  const row = await prisma.jobRole.findFirst({
    where: { id: param(req, "id"), organizationId: orgOf(req) },
    include: { department: true, _count: { select: { employees: true } } },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row: { ...row, departmentName: row.department.name, employeeCount: row._count.employees } });
});

adminRouter.post("/job-roles/:id", requirePermission("employee.manage"), requireCsrf, async (req, res) => {
  try {
    const jobRole = await prisma.jobRole.findFirst({ where: { id: param(req, "id"), organizationId: orgOf(req) } });
    if (!jobRole) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const body = z.object({
      departmentId: z.string().min(1).optional(),
      name: z.string().min(2).optional(),
      description: z.string().optional(),
      status: z.enum(["active", "inactive"]).optional(),
    }).parse(req.body);
    let departmentId = jobRole.departmentId;
    if (body.departmentId) {
      const department = await prisma.department.findFirst({ where: { id: body.departmentId, organizationId: orgOf(req) } });
      if (!department) throw new Error("Select a department in this organization.");
      departmentId = department.id;
    }
    const updated = await prisma.jobRole.update({
      where: { id: jobRole.id },
      data: {
        departmentId,
        name: body.name?.trim() || jobRole.name,
        description: body.description ?? jobRole.description,
        status: body.status || jobRole.status,
      },
    });
    if ((body.name && body.name.trim() !== jobRole.name) || departmentId !== jobRole.departmentId) {
      const department = await prisma.department.findUnique({ where: { id: departmentId } });
      await prisma.employeeProfile.updateMany({
        where: { jobRoleId: jobRole.id },
        data: { designation: updated.name, departmentId, department: department?.name || "" },
      });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.get("/employees", requirePermission("employee.manage"), async (req, res) => {
  res.json({
    rows: await prisma.employeeProfile.findMany({
      where: { organizationId: orgOf(req) },
      include: { user: { select: publicUserSelect }, assignedDepartment: true, assignedJobRole: true },
      orderBy: { publicId: "asc" },
    }),
  });
});

adminRouter.get("/assignable-employees", requirePermission("task.manage"), async (req, res) => {
  res.json({ rows: await listAssignableEmployees(orgOf(req)) });
});

adminRouter.get("/assignable-qa", requirePermission("order.manage"), async (req, res) => {
  res.json({ rows: await listAssignableQaAdmins(orgOf(req)) });
});

adminRouter.get("/employees/:id", requirePermission("employee.manage"), async (req, res) => {
  const row = await prisma.employeeProfile.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { user: { select: publicUserSelect }, assignedDepartment: true, assignedJobRole: true, assignedTasks: true, producedOrders: true },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/employees/:id", requirePermission("employee.manage"), requireCsrf, async (req, res) => {
  const employee = await prisma.employeeProfile.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) }, include: { user: { select: { deletedAt: true } } } });
  if (!employee) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  if (employee.employmentStatus === "deleted" || employee.user.deletedAt) {
    res.status(400).json({ error: "This employee is deleted." });
    return;
  }
  try {
    const body = z.object({
      designation: z.string().optional(),
      department: z.string().optional(),
      departmentId: z.string().nullable().optional(),
      jobRoleId: z.string().nullable().optional(),
      employmentType: z.string().optional(),
      workLocation: z.string().optional(),
      skills: z.string().optional(),
      availability: z.string().optional(),
      employmentStatus: z.string().optional(),
    }).parse(req.body);
    const assignment = body.departmentId !== undefined || body.jobRoleId !== undefined
      ? await resolveEmployeeAssignment(orgOf(req), body.departmentId, body.jobRoleId)
      : null;
    res.json(await prisma.employeeProfile.update({
      where: { id: employee.id },
      data: {
        designation: assignment ? assignment.designation : body.designation,
        department: assignment ? assignment.department : body.department,
        departmentId: assignment ? assignment.departmentId : undefined,
        jobRoleId: assignment ? assignment.jobRoleId : undefined,
        employmentType: body.employmentType,
        workLocation: body.workLocation,
        skills: body.skills,
        availability: body.availability,
        employmentStatus: body.employmentStatus,
      },
    }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.post("/employees", requirePermission("employee.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    const body = z.object({
      email: z.string().email(),
      fullName: z.string().min(2),
      role: z.enum(["PRODUCER", "QUALITY_ANALYST", "ACCOUNT_MANAGER", "SALES_EXECUTIVE", "STUDIO_MANAGER"]).optional(),
      designation: z.string().optional(),
      departmentId: z.string().optional(),
      jobRoleId: z.string().optional(),
    }).parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing) throw new Error("An account with this email already exists.");
    const assignment = await resolveEmployeeAssignment(orgOf(req), body.departmentId, body.jobRoleId);
    const [firstName, ...rest] = body.fullName.split(" ");
    const created = await prisma.user.create({
      data: { email: body.email.toLowerCase(), firstName, lastName: rest.join(" "), role: "PRODUCER", accountStatus: "PENDING", isActive: false },
    });
    const employee = await prisma.employeeProfile.create({
      data: {
        userId: created.id,
        organizationId: orgOf(req),
        publicId: await nextPublicId("EMP"),
        department: assignment.department,
        designation: assignment.designation || body.designation || "",
        departmentId: assignment.departmentId,
        jobRoleId: assignment.jobRoleId,
        skills: "",
      },
    });
    const token = crypto.randomBytes(32).toString("hex");
    await prisma.accountInvitation.create({
      data: { userId: created.id, tokenHash: hashToken(token), purpose: "employee", invitedById: actor.id, expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000) },
    });
    const organization = await prisma.organization.findUnique({ where: { id: orgOf(req) } });
    await sendRenderedMail(created.email, employeeWelcomeEmail({
      firstName,
      employeeId: employee.publicId,
      department: employee.department,
      jobRole: employee.designation,
      organizationName: organization?.name || "Content Club",
      activationUrl: `${env.appUrl}/activate/${token}`,
      expiresIn: "72 hours",
    }));
    res.status(201).json(employee);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.get("/administrators", requirePermission("admin.manage"), async (req, res) => {
  res.json({ rows: await prisma.administratorProfile.findMany({ where: { organizationId: orgOf(req), user: { protectedAccount: false } }, include: { user: { select: publicUserSelect } } }) });
});

adminRouter.get("/administrators/:id", requirePermission("admin.manage"), async (req, res) => {
  const row = await prisma.administratorProfile.findFirst({
    where: { id: param(req, "id"), organizationId: orgOf(req) },
    include: { user: { select: { ...publicUserSelect, protectedAccount: true } } },
  });
  if (!row || row.user.protectedAccount) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/administrators/:id", requirePermission("admin.manage"), requireCsrf, async (req, res) => {
  const admin = await prisma.administratorProfile.findFirst({ where: { id: param(req, "id"), organizationId: orgOf(req) }, include: { user: { select: { deletedAt: true } } } });
  if (!admin) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  if (admin.user.deletedAt) {
    res.status(400).json({ error: "This administrator is deleted." });
    return;
  }
  const protectedTarget = await prisma.user.findUnique({ where: { id: admin.userId }, select: { protectedAccount: true } });
  if (protectedTarget?.protectedAccount) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const body = z.object({ department: z.string().optional(), notes: z.string().optional(), administratorRole: z.string().optional() }).parse(req.body);
  res.json(await prisma.administratorProfile.update({ where: { id: admin.id }, data: body }));
});

adminRouter.post("/administrators", requirePermission("admin.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    const body = z.object({ email: z.string().email(), fullName: z.string().min(2), role: z.literal("SUPER_ADMIN").default("SUPER_ADMIN") }).parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing) throw new Error("An account with this email already exists.");
    const [firstName, ...rest] = body.fullName.split(" ");
    const created = await prisma.user.create({
      data: { email: body.email.toLowerCase(), firstName, lastName: rest.join(" "), role: body.role, accountStatus: "PENDING", isActive: false, passwordHash: await hashPassword(crypto.randomBytes(12).toString("hex")) },
    });
    const admin = await prisma.administratorProfile.create({
      data: { userId: created.id, organizationId: orgOf(req), administratorRole: body.role, notes: "" },
    });
    const token = crypto.randomBytes(32).toString("hex");
    await prisma.accountInvitation.create({
      data: { userId: created.id, tokenHash: hashToken(token), purpose: "admin", invitedById: actor.id, expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000) },
    });
    await sendRenderedMail(created.email, adminWelcomeEmail({
      firstName,
      activationUrl: `${env.appUrl}/activate/${token}`,
      expiresIn: "72 hours",
    }));
    res.status(201).json(admin);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.post("/users/:id/resend-invite", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    const target = await prisma.user.findUnique({
      where: { id: param(req, "id") },
      include: { administratorProfile: true, employeeProfile: true, clientProfile: true },
    });
    const orgId = orgOf(req);
    const targetOrg = target?.administratorProfile?.organizationId || target?.employeeProfile?.organizationId || target?.clientProfile?.organizationId;
    if (!target || targetOrg !== orgId) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    if (target.deletedAt) throw new Error("This account is deleted.");
    if (target.protectedAccount) throw new Error("The protected administrator account cannot be reset through an administrative shortcut.");
    const token = crypto.randomBytes(32).toString("hex");
    const purpose = target.clientProfile ? "client" : target.employeeProfile ? "employee" : "admin";
    await prisma.accountInvitation.create({
      data: { userId: target.id, tokenHash: hashToken(token), purpose, invitedById: actor.id, expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000) },
    });
    const activationUrl = `${env.appUrl}/activate/${token}`;
    const rendered = target.employeeProfile
      ? employeeWelcomeEmail({
        firstName: target.firstName,
        employeeId: target.employeeProfile.publicId,
        department: target.employeeProfile.department,
        jobRole: target.employeeProfile.designation,
        organizationName: "Content Club",
        activationUrl,
        expiresIn: "72 hours",
      })
      : target.clientProfile
        ? clientWelcomeEmail({
          clientName: `${target.firstName} ${target.lastName}`.trim() || target.email,
          clientId: target.clientProfile.publicId,
          companyName: target.clientProfile.companyName,
          activationUrl,
          expiresIn: "72 hours",
        })
        : adminWelcomeEmail({ firstName: target.firstName, activationUrl, expiresIn: "72 hours" });
    const mail = await sendRenderedMail(target.email, rendered);
    res.json({ ok: true, emailStatus: mail.status, activationPath: mail.status === "skipped_demo" && process.env.NODE_ENV !== "production" ? `/activate/${token}` : undefined });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Invite failed." });
  }
});

adminRouter.post("/users/:id/status", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const actor = currentUser(req);
  const target = await prisma.user.findUnique({
    where: { id: param(req, "id") },
    include: { administratorProfile: true, employeeProfile: true, clientProfile: true },
  });
  const orgId = orgOf(req);
  const targetOrg = target?.administratorProfile?.organizationId || target?.employeeProfile?.organizationId || target?.clientProfile?.organizationId;
  if (!target || targetOrg !== orgId) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  if (target.protectedAccount) {
    res.status(403).json({ error: "The protected administrator account cannot be deactivated." });
    return;
  }
  if (target.role === "SUPER_ADMIN" && req.body.active === false) {
    res.status(403).json({ error: "Cannot deactivate Super Admin." });
    return;
  }
  if (target.deletedAt) {
    res.status(400).json({ error: "This account is deleted." });
    return;
  }
  const active = Boolean(req.body.active);
  await prisma.user.update({
    where: { id: target.id },
    data: { isActive: active, accountStatus: active ? "ACTIVE" : "INACTIVE" },
  });
  await sendRenderedMail(target.email, accountStatusEmail({ firstName: target.firstName, status: active ? "ACTIVE" : "INACTIVE" }));
  await logActivity({ organizationId: orgId, actorId: actor.id, event: "user_status_changed", message: target.email });
  res.json({ ok: true });
});

adminRouter.get("/orders", requirePermission("order.manage"), async (req, res) => {
  const rows = await prisma.order.findMany({
    where: { organizationId: orgOf(req) },
    include: {
      client: true,
      package: true,
      assignedProducer: { include: { user: { select: publicUserSelect } } },
      assignedAccountManager: { include: { user: { select: publicUserSelect } } },
      assignedQaAdministrator: { include: { user: { select: publicUserSelect } } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    rows: rows.map((row) => ({
      ...row,
      assignedNames: [row.assignedProducer, row.assignedQaAdministrator || row.assignedAccountManager]
        .filter(Boolean)
        .map((person) => `${person?.user.firstName || ""} ${person?.user.lastName || ""}`.trim() || person?.user.email || "")
        .filter(Boolean)
        .join(", ") || "Unassigned",
      revisionsAllowed: clientRevisionLimit(row.revisionsAllowed),
    })),
  });
});

adminRouter.get("/orders/:id", requirePermission("order.manage"), async (req, res) => {
  const row = await prisma.order.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { client: { include: { user: { select: publicUserSelect } } }, package: { include: { deliverables: true } }, tasks: true, payments: true, deliverables: true, statusHistory: true, timeLogs: true, creditLogs: true, attachments: { where: { deletedAt: null } }, assignedProducer: { include: { user: { select: publicUserSelect } } }, assignedAccountManager: { include: { user: { select: publicUserSelect } } }, assignedQaAdministrator: { include: { user: { select: publicUserSelect } } } },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({
    row: { ...row, revisionsAllowed: clientRevisionLimit(row.revisionsAllowed) },
    nextStages: permittedOrderStages(currentUser(req).role, row.workflowStage),
    revisionLimit: clientRevisionLimit(row.revisionsAllowed),
  });
});

adminRouter.post("/orders", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const body = z.object({ clientId: z.string(), packageSlug: z.string(), title: z.string().min(2), requirements: z.string().optional() }).parse(req.body);
    const client = await prisma.clientProfile.findFirst({ where: { publicId: body.clientId, organizationId: orgOf(req) } });
    const pkg = await prisma.package.findFirst({ where: { slug: body.packageSlug }, include: { deliverables: true } });
    if (!client || !pkg) throw new Error("Client or package not found.");
    if (client.accountStatus === "deleted") throw new Error("This client is deleted.");
    const subscription = await prisma.subscription.findFirst({ where: { clientId: client.id, packageId: pkg.id }, orderBy: { createdAt: "desc" } });
    const price = Number(subscription?.agreedPrice ?? pkg.basePrice);
    const gst = Number(subscription?.gstAmount ?? (price * Number(pkg.gstRate) / 100));
    const order = await prisma.order.create({
      data: {
        publicId: await nextPublicId("ORD"),
        title: body.title,
        organizationId: orgOf(req),
        clientId: client.id,
        serviceId: pkg.serviceId,
        packageId: pkg.id,
        subscriptionId: subscription?.id,
        packageSnapshotName: subscription?.packageSnapshotName || pkg.name,
        packageSnapshotPrice: price,
        requirements: body.requirements || "",
        referenceLinks: "",
        lifecycleStage: "requested",
        subtotal: subscription ? 0 : price,
        gstAmount: subscription ? 0 : gst,
        total: subscription ? 0 : price + gst,
        revisionsAllowed: clientRevisionLimit(pkg.revisionsIncluded),
        turnaroundSnapshot: pkg.turnaroundDays,
        creditBudgetSnapshot: pkg.aiCreditBudget,
        deliverablesSnapshot: pkg.deliverables.map((line) => line.text),
        createdById: user.id,
      },
    });
    const createdClient = await prisma.clientProfile.findUnique({ where: { id: client.id }, include: { user: { select: publicUserSelect }, organization: true } });
    if (createdClient) {
      await notifyUser({
        organizationId: orgOf(req),
        recipientId: createdClient.userId,
        workspace: "client",
        title: `Order created ${order.publicId}`,
        message: `${order.title} was created.`,
        actionUrl: `/client/orders/${order.publicId}`,
        relatedPublicId: order.publicId,
        email: createdClient.user.email,
        emailSubject: `Order ${order.publicId} created — Content Club`,
        recipientName: createdClient.user.firstName,
        renderedEmail: orderEmail({
          kind: "created",
          clientName: createdClient.user.firstName || createdClient.companyName,
          orderId: order.publicId,
          serviceName: order.packageSnapshotName || pkg.name,
          orderDate: order.createdAt,
          amount: Number(order.total),
          status: order.workflowStage,
        }),
      });
    }
    res.status(201).json(order);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.post("/orders/:id/transition", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!order) throw new Error("Not found.");
    const toStage = String(req.body.toStage || "");
    if (!permittedOrderStages(user.role, order.workflowStage).includes(toStage)) throw new Error("Invalid transition.");
    if (toStage === "assigned" && !order.assignedProducerId) throw new Error("Assign a producer before marking this order assigned.");
    if (toStage === "quality_review" && !order.assignedQaAdministratorId) throw new Error("Assign a quality check admin before quality review.");
    await prisma.order.update({
      where: { id: order.id },
      data: { workflowStage: toStage, orderStatus: toStage === "completed" ? "completed" : order.orderStatus },
    });
    await prisma.orderStatusHistory.create({ data: { orderId: order.id, fromStage: order.workflowStage, toStage, note: String(req.body.note || ""), actorId: user.id } });
    const client = await prisma.clientProfile.findUnique({ where: { id: order.clientId }, include: { user: { select: publicUserSelect } } });
    if (client) {
      const kind = toStage === "completed" ? "completed" : toStage === "assigned" || toStage === "requirements_review" ? "confirmed" : "updated";
      await notifyUser({
        organizationId: orgOf(req),
        recipientId: client.userId,
        workspace: "client",
        title: "Order update",
        message: `${order.publicId} moved to ${toStage.replace(/_/g, " ")}.`,
        actionUrl: `/client/orders/${order.publicId}`,
        relatedPublicId: order.publicId,
        email: client.user.email,
        emailSubject: "Order update — Content Club",
        recipientName: client.user.firstName,
        renderedEmail: orderEmail({
          kind,
          clientName: client.user.firstName || client.companyName,
          orderId: order.publicId,
          serviceName: order.packageSnapshotName || "Service",
          orderDate: order.createdAt,
          amount: Number(order.total),
          status: toStage.replace(/_/g, " "),
        }),
      });
    }
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Transition failed." });
  }
});

adminRouter.post("/orders/:id", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!order) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  try {
    const body = z.object({
      title: z.string().optional(),
      requirements: z.string().optional(),
      priority: z.string().optional(),
      lifecycleStage: z.string().optional(),
      assignedProducerId: z.string().nullable().optional(),
      assignedQaAdministratorId: z.string().nullable().optional(),
    }).parse(req.body);
    const producerId = body.assignedProducerId === undefined ? order.assignedProducerId : body.assignedProducerId;
    if (producerId) await requireAssignableEmployee(orgOf(req), producerId);
    let qaUserId = "";
    if (body.assignedQaAdministratorId) {
      const qa = await requireAssignableQaAdmin(orgOf(req), body.assignedQaAdministratorId);
      qaUserId = qa.userId;
    }
    if (producerId && qaUserId) {
      const producer = await prisma.employeeProfile.findUnique({ where: { id: producerId }, select: { userId: true } });
      if (producer?.userId === qaUserId) throw new Error("Quality check can't be the producer.");
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        ...body,
        ...(body.assignedQaAdministratorId !== undefined ? { assignedAccountManagerId: null } : {}),
      },
    });
    if (updated.assignedProducerId) {
      await ensureProducerOrderTasks({
        organizationId: orgOf(req),
        employeeId: updated.assignedProducerId,
        actorId: currentUser(req).id,
      });
    }
    if (updated.assignedProducerId && updated.workflowStage === "requirements_review") {
      const advanced = await prisma.order.update({
        where: { id: updated.id },
        data: { workflowStage: "assigned" },
      });
      await prisma.orderStatusHistory.create({
        data: { orderId: updated.id, fromStage: updated.workflowStage, toStage: "assigned", note: "Producer assigned", actorId: currentUser(req).id },
      });
      res.json(advanced);
      return;
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.get("/tasks", requirePermission("task.manage"), async (req, res) => {
  res.json({ rows: await prisma.task.findMany({ where: { organizationId: orgOf(req) }, include: { client: true, order: true, assignedEmployee: { include: { user: { select: publicUserSelect } } } }, orderBy: { createdAt: "desc" } }) });
});

adminRouter.get("/tasks/:id", requirePermission("task.manage"), async (req, res) => {
  const row = await prisma.task.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { client: true, order: true, assignedEmployee: { include: { user: { select: publicUserSelect } } }, comments: { include: { author: { select: publicUserSelect } } }, attachments: { where: { deletedAt: null } }, statusHistory: { orderBy: { createdAt: "asc" } }, assignmentHistory: { orderBy: { createdAt: "asc" } } },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const deliverables = await prisma.deliverable.findMany({ where: { orderId: row.orderId, title: { startsWith: `[${row.publicId}]` } }, orderBy: { version: "asc" } });
  res.json({ row: { ...row, deliverables } });
});

adminRouter.post("/tasks", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const body = z.object({ orderId: z.string(), title: z.string().min(2), description: z.string().optional(), assignedEmployeeId: z.string().optional() }).parse(req.body);
    const order = await prisma.order.findFirst({ where: { publicId: body.orderId, organizationId: orgOf(req) } });
    if (!order) throw new Error("Order not found.");
    if (body.assignedEmployeeId) await requireAssignableEmployee(orgOf(req), body.assignedEmployeeId);
    const task = await prisma.task.create({
      data: {
        publicId: await nextPublicId("TSK"),
        organizationId: orgOf(req),
        orderId: order.id,
        clientId: order.clientId,
        serviceId: order.serviceId,
        title: body.title,
        description: body.description || "",
        targetAudience: "",
        contentObjective: "",
        referenceLinks: "",
        brandGuidelines: "",
        specialInstructions: "",
        internalNotes: "",
        assignedEmployeeId: body.assignedEmployeeId || null,
        status: body.assignedEmployeeId ? "assigned" : "submitted",
        createdById: user.id,
      },
    });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, toStatus: task.status, actorId: user.id } });
    if (body.assignedEmployeeId) {
      await prisma.taskAssignmentHistory.create({ data: { taskId: task.id, toEmployeeId: body.assignedEmployeeId, actorId: user.id } });
    }
    res.status(201).json(task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.post("/tasks/:id/comments", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!task) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const body = z.object({ body: z.string().min(1), internal: z.boolean().optional() }).parse(req.body);
  res.status(201).json(await prisma.taskComment.create({
    data: { taskId: task.id, authorId: currentUser(req).id, body: body.body, internal: Boolean(body.internal) },
  }));
});

adminRouter.post("/attachments/:id/delete", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  const attachment = await prisma.attachment.findFirst({ where: { id: param(req, "id"), organizationId: orgOf(req), deletedAt: null } });
  if (!attachment) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json(await prisma.attachment.update({ where: { id: attachment.id }, data: { deletedAt: new Date() } }));
});

adminRouter.post("/tasks/:id", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!task) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const body = z.object({ status: z.string().optional(), assignedEmployeeId: z.string().nullable().optional(), priority: z.string().optional(), internalNotes: z.string().optional(), expectedDeliveryDate: z.string().optional() }).parse(req.body);
    if (body.assignedEmployeeId) {
      res.json(await assignTask({
        taskId: task.id,
        organizationId: orgOf(req),
        employeeId: body.assignedEmployeeId,
        actorId: user.id,
        priority: body.priority,
        deadline: body.expectedDeliveryDate,
        instructions: body.internalNotes,
      }));
      return;
    }
    if (body.status && body.status !== task.status) {
      if (!canAdminTransition(task.status, body.status)) throw new Error("This status change is not allowed.");
      await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: task.status, toStatus: body.status, actorId: user.id } });
    }
    res.json(await prisma.task.update({
      where: { id: task.id },
      data: {
        status: body.status || task.status,
        priority: body.priority || task.priority,
        internalNotes: body.internalNotes ?? task.internalNotes,
        expectedDeliveryDate: body.expectedDeliveryDate ? new Date(body.expectedDeliveryDate) : task.expectedDeliveryDate,
      },
    }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.post("/tasks/:id/assign", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!task) throw new Error("Task not found.");
    const body = z.object({
      assignedEmployeeId: z.string().min(1),
      priority: z.string().optional(),
      deadline: z.string().optional(),
      instructions: z.string().optional(),
    }).parse(req.body);
    res.json(await assignTask({
      taskId: task.id,
      organizationId: orgOf(req),
      employeeId: body.assignedEmployeeId,
      actorId: user.id,
      priority: body.priority,
      deadline: body.deadline,
      instructions: body.instructions,
    }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Assignment failed." });
  }
});

adminRouter.post("/tasks/:id/quality/approve", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  try {
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!task) throw new Error("Task not found.");
    res.json(await approveAndSubmitToClient({ taskId: task.id, organizationId: orgOf(req), actorId: currentUser(req).id, note: String(req.body.note || "") }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Approval failed." });
  }
});

adminRouter.post("/tasks/:id/quality/reject", requirePermission("task.manage"), requireCsrf, upload.array("files", 8), async (req, res) => {
  try {
    const user = currentUser(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!task) throw new Error("Task not found.");
    const updated = await rejectQuality({
      taskId: task.id,
      organizationId: orgOf(req),
      actorId: user.id,
      reason: String(req.body.reason || "Corrections required"),
      notes: String(req.body.notes || ""),
      deadline: String(req.body.deadline || ""),
    });
    await saveTaskUploads({
      files: uploadedFiles(req),
      organizationId: orgOf(req),
      orderId: task.orderId,
      taskId: task.id,
      uploadedById: user.id,
      purpose: "qa_reference",
      clientVisible: false,
    });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Rejection failed." });
  }
});

adminRouter.post("/tasks/:id/complete", requirePermission("task.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!task) throw new Error("Task not found.");
    if (!["approved", "submitted_to_client"].includes(task.status)) throw new Error("Only approved work can be completed.");
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: task.status, toStatus: "completed", actorId: user.id } });
    res.json(await prisma.task.update({ where: { id: task.id }, data: { status: "completed" } }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Complete failed." });
  }
});

adminRouter.get("/production", requirePermission("task.manage"), async (req, res) => {
  const tasks = await prisma.task.findMany({ where: { organizationId: orgOf(req) }, include: { client: true } });
  res.json({ rows: tasks });
});

adminRouter.get("/approvals", requirePermission("task.manage"), async (req, res) => {
  res.json({ rows: await prisma.task.findMany({ where: { organizationId: orgOf(req), status: { in: ["review", "quality_check"] } }, include: { client: true, order: true, assignedEmployee: { include: { user: { select: publicUserSelect } } } } }) });
});

adminRouter.get("/deliverables", requirePermission("order.manage"), async (req, res) => {
  res.json({ rows: await prisma.deliverable.findMany({ where: { order: { organizationId: orgOf(req) } }, include: { order: true }, orderBy: { createdAt: "desc" } }) });
});

adminRouter.get("/services", requirePermission("service.manage"), async (_req, res) => {
  res.json({ rows: await prisma.service.findMany({ include: { packages: true }, orderBy: { sortOrder: "asc" } }) });
});

adminRouter.get("/services/:id", requirePermission("service.manage"), async (req, res) => {
  const row = await prisma.service.findFirst({
    where: { OR: [{ id: param(req, "id") }, { slug: param(req, "id") }] },
    include: { packages: true },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/services/:id", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  const service = await prisma.service.findFirst({ where: { OR: [{ id: param(req, "id") }, { slug: param(req, "id") }] } });
  if (!service) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const body = z.object({ name: z.string().optional(), description: z.string().optional(), publicationStatus: z.string().optional(), homepageVisible: z.boolean().optional(), status: z.string().optional() }).parse(req.body);
  res.json(await prisma.service.update({ where: { id: service.id }, data: body }));
});

adminRouter.get("/packages", requirePermission("service.manage"), async (_req, res) => {
  const rows = await prisma.package.findMany({
    include: { service: true, deliverables: true, orderTemplates: { orderBy: { sortOrder: "asc" } }, _count: { select: { orders: true, subscriptions: true, applications: true, includedInBundles: true } } },
    orderBy: { sortOrder: "asc" },
  });
  res.json({ rows });
});

adminRouter.get("/packages/:id", requirePermission("service.manage"), async (req, res) => {
  const row = await prisma.package.findFirst({
    where: { slug: param(req, "id") },
    include: { service: true, deliverables: true, bundleComponents: true, orderTemplates: { orderBy: { sortOrder: "asc" } }, _count: { select: { orders: true, subscriptions: true, applications: true, includedInBundles: true } } },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/packages", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    if (user.role !== "SUPER_ADMIN" && !user.employeeProfile) throw new Error("Only an administrator or employee can create packages.");
    const body = z.object({ serviceSlug: z.string(), name: z.string().min(2), slug: z.string().optional(), description: z.string().optional(), basePrice: z.number() }).parse(req.body);
    const service = await prisma.service.findUnique({ where: { slug: body.serviceSlug } });
    if (!service) throw new Error("Service not found.");
    const slug = (body.slug || body.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
    const pkg = await prisma.package.create({
      data: { serviceId: service.id, slug, name: body.name, description: body.description || "", terms: "", basePrice: body.basePrice, status: "inactive", publicationStatus: "draft" },
    });
    res.status(201).json(pkg);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.post("/packages/:id", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    if (user.role !== "SUPER_ADMIN" && !user.employeeProfile) {
      res.status(403).json({ error: "Only an administrator or employee can edit packages." });
      return;
    }
    const pkg = await prisma.package.findFirst({ where: { slug: param(req, "id") } });
    if (!pkg) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const body = z.object({
      name: z.string().optional(),
      description: z.string().optional(),
      shortDescription: z.string().optional(),
      basePrice: z.coerce.number().min(0).optional(),
      promotionalPrice: z.coerce.number().min(0).nullable().optional(),
      gstRate: z.coerce.number().min(0).optional(),
      publicationStatus: z.string().optional(),
      homepageVisible: z.boolean().optional(),
      featured: z.boolean().optional(),
      sortOrder: z.number().optional(),
      turnaroundDays: z.number().optional(),
      revisionsIncluded: z.number().optional(),
      aiCreditBudget: z.number().optional(),
      taskAllowance: z.number().optional(),
      orderAllowance: z.number().optional(),
      subscriptionMonths: z.number().optional(),
      badge: z.string().optional(),
      ctaText: z.string().optional(),
      deliverables: z.array(z.string()).optional(),
    }).parse(req.body);
    const { deliverables, promotionalPrice, ...fields } = body;
    const updated = await prisma.package.update({
      where: { id: pkg.id },
      data: {
        ...fields,
        ...(promotionalPrice !== undefined ? { promotionalPrice: promotionalPrice && promotionalPrice > 0 ? promotionalPrice : null } : {}),
      },
    });
    if (deliverables) {
      await prisma.packageDeliverable.deleteMany({ where: { packageId: pkg.id } });
      await prisma.packageDeliverable.createMany({ data: deliverables.map((text, index) => ({ packageId: pkg.id, text, sortOrder: index })) });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.post("/packages/:id/duplicate", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  const source = await prisma.package.findFirst({ where: { slug: param(req, "id") }, include: { deliverables: true } });
  if (!source) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  let slug = `${source.slug}-copy`;
  let suffix = 2;
  while (await prisma.package.findFirst({ where: { serviceId: source.serviceId, slug } })) {
    slug = `${source.slug}-copy-${suffix}`;
    suffix += 1;
  }
  const copy = await prisma.package.create({
    data: {
      serviceId: source.serviceId,
      slug,
      name: `${source.name} copy`,
      description: source.description,
      shortDescription: source.shortDescription,
      basePrice: source.basePrice,
      promotionalPrice: source.promotionalPrice,
      gstRate: source.gstRate,
      billingType: source.billingType,
      billingInterval: source.billingInterval,
      subscriptionMonths: source.subscriptionMonths,
      turnaroundDays: source.turnaroundDays,
      revisionsIncluded: source.revisionsIncluded,
      aiCreditBudget: source.aiCreditBudget,
      taskAllowance: source.taskAllowance,
      orderAllowance: source.orderAllowance,
      status: "inactive",
      publicationStatus: "draft",
      homepageVisible: false,
      featured: false,
      terms: source.terms,
    },
  });
  await prisma.packageDeliverable.createMany({ data: source.deliverables.map((line) => ({ packageId: copy.id, text: line.text, sortOrder: line.sortOrder })) });
  const templates = await prisma.packageOrderTemplate.findMany({ where: { packageId: source.id }, orderBy: { sortOrder: "asc" } });
  if (templates.length) {
    await prisma.packageOrderTemplate.createMany({
      data: templates.map((row) => ({
        packageId: copy.id,
        name: row.name,
        description: row.description,
        quantity: row.quantity,
        deliverableRequirements: row.deliverableRequirements,
        turnaroundDays: row.turnaroundDays,
        isActive: row.isActive,
        sortOrder: row.sortOrder,
      })),
    });
  }
  res.json(copy);
});

const orderTemplateBody = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  quantity: z.number().int().min(1).optional(),
  deliverableRequirements: z.string().optional(),
  turnaroundDays: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

adminRouter.post("/packages/:id/order-templates", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  try {
    const pkg = await prisma.package.findFirst({ where: { slug: param(req, "id") } });
    if (!pkg) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const body = orderTemplateBody.parse(req.body);
    const count = await prisma.packageOrderTemplate.count({ where: { packageId: pkg.id } });
    const row = await prisma.packageOrderTemplate.create({
      data: {
        packageId: pkg.id,
        name: body.name,
        description: body.description || "",
        quantity: body.quantity || 1,
        deliverableRequirements: body.deliverableRequirements || "",
        turnaroundDays: body.turnaroundDays || pkg.turnaroundDays,
        isActive: body.isActive ?? true,
        sortOrder: count,
      },
    });
    res.status(201).json(row);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

adminRouter.post("/packages/:id/order-templates/:templateId", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  try {
    const pkg = await prisma.package.findFirst({ where: { slug: param(req, "id") } });
    if (!pkg) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const existing = await prisma.packageOrderTemplate.findFirst({ where: { id: param(req, "templateId"), packageId: pkg.id } });
    if (!existing) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const body = orderTemplateBody.partial().parse(req.body);
    res.json(await prisma.packageOrderTemplate.update({ where: { id: existing.id }, data: body }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

adminRouter.post("/packages/:id/order-templates/:templateId/remove", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  const pkg = await prisma.package.findFirst({ where: { slug: param(req, "id") } });
  if (!pkg) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const existing = await prisma.packageOrderTemplate.findFirst({ where: { id: param(req, "templateId"), packageId: pkg.id } });
  if (!existing) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  await prisma.order.updateMany({ where: { packageOrderTemplateId: existing.id }, data: { packageOrderTemplateId: null } });
  await prisma.packageOrderTemplate.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

adminRouter.post("/packages/:id/archive", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  const pkg = await prisma.package.findFirst({ where: { slug: param(req, "id") } });
  if (!pkg) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const restore = Boolean(req.body.restore);
  res.json(await prisma.package.update({
    where: { id: pkg.id },
    data: restore
      ? { archivedAt: null, publicationStatus: "draft", status: "inactive", homepageVisible: false }
      : { archivedAt: new Date(), publicationStatus: "archived", status: "inactive", homepageVisible: false },
  }));
});

adminRouter.post("/packages/:id/delete", requirePermission("service.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    if (actor.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "Only an administrator can delete packages." });
      return;
    }
    const pkg = await prisma.package.findFirst({
      where: { slug: param(req, "id") },
      include: { _count: { select: { orders: true, subscriptions: true, applications: true, includedInBundles: true } } },
    });
    if (!pkg) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    if (pkg._count.orders || pkg._count.subscriptions || pkg._count.applications) {
      res.status(409).json({ error: "This package is linked to client requests, subscriptions, or orders. Archive it to hide it from the catalogue." });
      return;
    }
    if (pkg._count.includedInBundles) {
      res.status(409).json({ error: "This package is included in a bundle. Remove it from the bundle before deleting it." });
      return;
    }
    await prisma.$transaction(async (tx) => {
      await tx.bundleComponent.deleteMany({ where: { bundleId: pkg.id } });
      await tx.packageDeliverable.deleteMany({ where: { packageId: pkg.id } });
      await tx.packageOrderTemplate.deleteMany({ where: { packageId: pkg.id } });
      await tx.package.delete({ where: { id: pkg.id } });
    });
    await logActivity({ organizationId: orgOf(req), actorId: actor.id, event: "package_deleted", message: `Package deleted: ${pkg.slug}`, metadata: { module: "packages", recordId: pkg.slug } });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Delete failed." });
  }
});

adminRouter.get("/payments", requirePermission("order.manage"), async (req, res) => {
  res.json({ rows: await prisma.paymentRecord.findMany({ where: { organizationId: orgOf(req) }, include: { client: true }, orderBy: { createdAt: "desc" } }) });
});

adminRouter.get("/payments/:id", requirePermission("order.manage"), async (req, res) => {
  const row = await prisma.paymentRecord.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { client: true, order: true, subscription: true },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/payments", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  const user = currentUser(req);
  const body = z.object({ clientId: z.string(), amount: z.number(), orderId: z.string().optional(), notes: z.string().optional() }).parse(req.body);
  const client = await prisma.clientProfile.findFirst({ where: { publicId: body.clientId, organizationId: orgOf(req) } });
  if (!client) {
    res.status(404).json({ error: "Client not found." });
    return;
  }
  if (client.accountStatus === "deleted") {
    res.status(400).json({ error: "This client is deleted." });
    return;
  }
  const order = body.orderId ? await prisma.order.findFirst({ where: { publicId: body.orderId, clientId: client.id } }) : null;
  const payment = await prisma.paymentRecord.create({
    data: {
      publicId: await nextPublicId("PAY"),
      organizationId: orgOf(req),
      clientId: client.id,
      orderId: order?.id,
      amount: body.amount,
      notes: body.notes || "",
      createdById: user.id,
    },
  });
  const billedClient = await prisma.clientProfile.findUnique({ where: { id: client.id }, include: { user: { select: publicUserSelect } } });
  if (billedClient) {
    await sendRenderedMail(billedClient.user.email, paymentEmail({
      kind: "invoice",
      clientName: billedClient.user.firstName || billedClient.companyName,
      paymentId: payment.publicId,
      orderId: order?.publicId,
      total: Number(payment.amount),
      received: Number(payment.amountReceived),
      outstanding: Number(payment.amount) - Number(payment.amountReceived),
      status: payment.status,
    }));
  }
  res.status(201).json(payment);
});

adminRouter.post("/payments/:id/record", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  const payment = await prisma.paymentRecord.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!payment) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const received = Number(req.body.amountReceived ?? payment.amountReceived);
  const amount = Number(payment.amount);
  const status = req.body.markOverdue ? "overdue" : received <= 0 ? "pending" : received < amount ? "partial" : "paid";
  const updated = await prisma.paymentRecord.update({
    where: { id: payment.id },
    data: {
      amountReceived: received,
      method: String(req.body.method || payment.method),
      reference: String(req.body.reference || payment.reference),
      notes: String(req.body.notes || payment.notes),
      status,
      recordedAt: new Date(),
    },
  });
  if (payment.subscriptionId && status === "paid") {
    await prisma.subscription.update({ where: { id: payment.subscriptionId }, data: { paymentStatus: "paid" } });
  }
  const paidClient = await prisma.clientProfile.findUnique({ where: { id: payment.clientId }, include: { user: { select: publicUserSelect } } });
  if (paidClient) {
    const outstanding = Math.max(amount - received, 0);
    await sendRenderedMail(paidClient.user.email, paymentEmail({
      kind: status === "partial" ? "partial" : status === "paid" ? "received" : outstanding > 0 ? "outstanding" : "received",
      clientName: paidClient.user.firstName || paidClient.companyName,
      paymentId: payment.publicId,
      total: amount,
      received,
      outstanding,
      paidAt: updated.recordedAt,
      status,
    }));
  }
  await logActivity({ organizationId: orgOf(req), actorId: currentUser(req).id, event: "payment_recorded", message: payment.publicId });
  res.json(updated);
});

adminRouter.get("/contracts", requirePermission("client.manage"), async (req, res) => {
  res.json({ rows: await prisma.contract.findMany({ where: { organizationId: orgOf(req) }, include: { client: true }, orderBy: { createdAt: "desc" } }) });
});

adminRouter.get("/contracts/:id", requirePermission("client.manage"), async (req, res) => {
  const row = await prisma.contract.findFirst({
    where: { publicId: param(req, "id"), organizationId: orgOf(req) },
    include: { client: true, attachments: true },
  });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json({ row });
});

adminRouter.post("/contracts/:id/upload", requirePermission("client.manage"), requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const contract = await prisma.contract.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
    if (!contract || !req.file) throw new Error("No file selected.");
    if (!req.file.originalname.toLowerCase().endsWith(".pdf")) throw new Error("Contract files must be PDF.");
    const category = classifyUpload(req.file.originalname, req.file.size);
    await prisma.attachment.create({
      data: {
        organizationId: orgOf(req),
        contractId: contract.id,
        purpose: "contract",
        category,
        clientVisible: true,
        originalFilename: req.file.originalname,
        storedPath: req.file.path,
        fileSize: req.file.size,
        contentType: req.file.mimetype,
        uploadedById: currentUser(req).id,
      },
    });
    res.json(await prisma.contract.update({
      where: { id: contract.id },
      data: { documentPath: req.file.path, documentStatus: "uploaded", status: contract.status === "draft" ? "active" : contract.status },
    }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Upload failed." });
  }
});

adminRouter.post("/contracts", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const user = currentUser(req);
  const body = z.object({ clientId: z.string(), title: z.string().min(2), value: z.number().optional(), notes: z.string().optional() }).parse(req.body);
  const client = await prisma.clientProfile.findFirst({ where: { publicId: body.clientId, organizationId: orgOf(req) } });
  if (!client) {
    res.status(404).json({ error: "Client not found." });
    return;
  }
  if (client.accountStatus === "deleted") {
    res.status(400).json({ error: "This client is deleted." });
    return;
  }
  const contract = await prisma.contract.create({
    data: { publicId: await nextPublicId("CON"), organizationId: orgOf(req), clientId: client.id, title: body.title, value: body.value || 0, notes: body.notes || "", createdById: user.id },
  });
  const contractClient = await prisma.clientProfile.findUnique({ where: { id: client.id }, include: { user: { select: publicUserSelect } } });
  if (contractClient) {
    await sendRenderedMail(contractClient.user.email, contractEmail({
      kind: "available",
      clientName: contractClient.user.firstName || contractClient.companyName,
      contractId: contract.publicId,
      title: contract.title,
      date: contract.createdAt,
      status: contract.status,
    }));
    await sendRenderedMail(contractClient.user.email, contractEmail({
      kind: "acknowledgement_requested",
      clientName: contractClient.user.firstName || contractClient.companyName,
      contractId: contract.publicId,
      title: contract.title,
      date: contract.createdAt,
      status: contract.status,
    }));
  }
  res.status(201).json(contract);
});

adminRouter.post("/contracts/:id", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const contract = await prisma.contract.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!contract) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const body = z.object({ title: z.string().optional(), status: z.string().optional(), notes: z.string().optional(), value: z.number().optional() }).parse(req.body);
  res.json(await prisma.contract.update({ where: { id: contract.id }, data: body }));
});

adminRouter.post("/contracts/:id/archive", requirePermission("client.manage"), requireCsrf, async (req, res) => {
  const contract = await prisma.contract.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!contract) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json(await prisma.contract.update({ where: { id: contract.id }, data: { status: "terminated" } }));
});

adminRouter.get("/notifications", async (req, res) => {
  const user = currentUser(req);
  res.json({ rows: await prisma.inAppNotification.findMany({ where: { recipientId: user.id }, orderBy: { createdAt: "desc" } }) });
});

adminRouter.post("/notifications/read-all", requireCsrf, async (req, res) => {
  await prisma.inAppNotification.updateMany({ where: { recipientId: currentUser(req).id, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

adminRouter.post("/notifications/:id/read", requireCsrf, async (req, res) => {
  const row = await prisma.inAppNotification.findFirst({ where: { id: param(req, "id"), recipientId: currentUser(req).id } });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json(await prisma.inAppNotification.update({ where: { id: row.id }, data: { readAt: row.readAt || new Date() } }));
});

adminRouter.get("/activity", requirePermission("org.settings"), async (req, res) => {
  const protectedIds = (await prisma.user.findMany({ where: { protectedAccount: true }, select: { id: true } })).map((row) => row.id);
  res.json({
    rows: await prisma.activityLog.findMany({
      where: { organizationId: orgOf(req), OR: [{ actorId: null }, { actorId: { notIn: protectedIds } }] },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  });
});

adminRouter.get("/settings", requirePermission("org.settings"), async (req, res) => {
  res.json({ organization: await prisma.organization.findUnique({ where: { id: orgOf(req) } }) });
});

adminRouter.post("/settings", requirePermission("org.settings"), requireCsrf, async (req, res) => {
  const body = z.object({ contactEmail: z.string().optional(), contactPhone: z.string().optional() }).parse(req.body);
  res.json(await prisma.organization.update({ where: { id: orgOf(req) }, data: body }));
});

adminRouter.get("/reports", requirePermission("client.manage"), async (req, res) => {
  const report = await adminReport(currentUser(req), String(req.query.kind || "clients"), String(req.query.from || ""), String(req.query.to || ""), String(req.query.status || ""));
  const download = String(req.query.download || "");
  if (download === "csv") {
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="content-club-report.csv"');
    res.send(csvBytes(report));
    return;
  }
  if (download === "pdf") {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="content-club-report.pdf"');
    res.send(await pdfBytes(report));
    return;
  }
  res.json(report);
});

adminRouter.post("/uploads", requirePermission("task.manage"), requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const user = currentUser(req);
    if (!req.file) throw new Error("No file selected.");
    const category = classifyUpload(req.file.originalname, req.file.size);
    if (req.body.taskId) {
      const task = await prisma.task.findFirst({ where: { id: String(req.body.taskId), organizationId: orgOf(req) } });
      if (!task) throw new Error("Task not found.");
    }
    const attachment = await prisma.attachment.create({
      data: {
        organizationId: orgOf(req),
        orderId: req.body.orderId || null,
        taskId: req.body.taskId || null,
        contractId: req.body.contractId || null,
        purpose: req.body.purpose || "task",
        category,
        clientVisible: req.body.clientVisible === "1",
        originalFilename: req.file.originalname,
        storedPath: req.file.path,
        fileSize: req.file.size,
        contentType: req.file.mimetype,
        uploadedById: user.id,
      },
    });
    res.status(201).json(attachment);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Upload failed." });
  }
});

adminRouter.post("/orders/:id/time", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  const user = currentUser(req);
  if (!user.employeeProfile) {
    res.status(403).json({ error: "Employee profile required." });
    return;
  }
  const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!order) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.status(201).json(await prisma.timeLog.create({ data: { orderId: order.id, employeeId: user.employeeProfile.id, minutes: Number(req.body.minutes || 0), note: String(req.body.note || "") } }));
});

adminRouter.post("/orders/:id/credits", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  const user = currentUser(req);
  const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), organizationId: orgOf(req) } });
  if (!order) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const credits = Number(req.body.credits || 0);
  const row = await prisma.creditLog.create({ data: { orderId: order.id, employeeId: user.employeeProfile?.id, credits, note: String(req.body.note || "") } });
  const used = await prisma.creditLog.aggregate({ where: { orderId: order.id }, _sum: { credits: true } });
  if ((used._sum.credits || 0) > order.creditBudgetSnapshot) {
    await prisma.order.update({ where: { id: order.id }, data: { creditAlert: true } });
  }
  res.status(201).json(row);
});

adminRouter.post("/deliverables", requirePermission("order.manage"), requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const order = await prisma.order.findFirst({ where: { publicId: String(req.body.orderId), organizationId: orgOf(req) } });
    if (!order) throw new Error("Order not found.");
    if (req.file) classifyUpload(req.file.originalname, req.file.size);
    const deliverable = await prisma.deliverable.create({
      data: {
        publicId: await nextPublicId("DEL"),
        orderId: order.id,
        title: String(req.body.title || "Deliverable"),
        storedPath: req.file?.path || "",
        originalFilename: req.file?.originalname || "",
        uploadedById: currentUser(req).id,
      },
    });
    res.status(201).json(deliverable);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Upload failed." });
  }
});

adminRouter.post("/records/:module/:id/delete", requirePermission("admin.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    if (actor.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "Only Super Admin can delete accounts." });
      return;
    }
    const module = param(req, "module");
    const recordId = param(req, "id");
    const organizationId = orgOf(req);
    let userId = "";
    let linked = false;
    if (module === "clients") {
      const client = await prisma.clientProfile.findFirst({ where: { publicId: recordId, organizationId }, include: { subscriptions: true, orders: true, tasks: true, payments: true, contracts: true } });
      if (!client) throw new Error("Record not found.");
      linked = Boolean(client.subscriptions.length || client.orders.length || client.tasks.length || client.payments.length || client.contracts.length);
      userId = client.userId;
    } else if (module === "employees") {
      const employee = await prisma.employeeProfile.findFirst({
        where: { publicId: recordId, organizationId },
        include: { assignedTasks: true, producedOrders: true, managedOrders: true, managedClients: true, managedSubscriptions: true, timeLogs: true, creditLogs: true },
      });
      if (!employee) throw new Error("Record not found.");
      linked = Boolean(employee.assignedTasks.length || employee.producedOrders.length || employee.managedOrders.length || employee.managedClients.length || employee.managedSubscriptions.length || employee.timeLogs.length || employee.creditLogs.length);
      userId = employee.userId;
    } else if (module === "administrators") {
      const admin = await prisma.administratorProfile.findFirst({ where: { id: recordId, organizationId } });
      if (!admin) throw new Error("Record not found.");
      userId = admin.userId;
    } else {
      throw new Error("Unknown module.");
    }
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new Error("This account cannot be deleted.");
    if (target.protectedAccount) throw new Error("The protected administrator account cannot be deleted.");
    if (target.id === actor.id) throw new Error("You cannot delete the account you are signed in with. Sign in as another administrator first.");
    if (target.deletedAt) throw new Error("This account is already deleted.");
    if (target.role === "SUPER_ADMIN") {
      const remainingAdmins = await prisma.administratorProfile.count({
        where: { organizationId, userId: { not: target.id }, user: { role: "SUPER_ADMIN", deletedAt: null } },
      });
      if (remainingAdmins < 1) throw new Error("Keep at least one administrator.");
    }
    const related = await Promise.all([
      prisma.taskComment.count({ where: { authorId: target.id } }),
      prisma.attachment.count({ where: { OR: [{ uploadedById: target.id }, { ownerUserId: target.id }] } }),
      prisma.deliverable.count({ where: { uploadedById: target.id } }),
      prisma.revisionRequest.count({ where: { requestedById: target.id } }),
      prisma.order.count({ where: { createdById: target.id } }),
      prisma.task.count({ where: { createdById: target.id } }),
      prisma.paymentRecord.count({ where: { createdById: target.id } }),
      prisma.contract.count({ where: { OR: [{ createdById: target.id }, { acknowledgedById: target.id }] } }),
      prisma.lead.count({ where: { OR: [{ assignedToId: target.id }, { createdById: target.id }] } }),
    ]);
    linked = linked || related.some((count) => count > 0) || Boolean(target.profileImage);
    if (linked) {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: target.id },
          data: {
            deletedAt: new Date(),
            isActive: false,
            accountStatus: "INACTIVE",
            email: `deleted+${target.id}@deleted.invalid`,
            passwordHash: "",
          },
        });
        await tx.clientProfile.updateMany({ where: { userId: target.id }, data: { accountStatus: "deleted" } });
        await tx.employeeProfile.updateMany({ where: { userId: target.id }, data: { employmentStatus: "deleted" } });
        await tx.accountInvitation.deleteMany({ where: { userId: target.id } });
        await tx.passwordResetGrant.deleteMany({ where: { userId: target.id } });
        await tx.otpChallenge.deleteMany({ where: { userId: target.id } });
        await tx.inAppNotification.deleteMany({ where: { recipientId: target.id } });
        if (module === "administrators") {
          await tx.order.updateMany({ where: { assignedQaAdministratorId: recordId }, data: { assignedQaAdministratorId: null } });
        }
      });
      await logActivity({ organizationId, actorId: actor.id, event: "user_status_changed", message: `Account deleted: ${module} by ${actor.email}`, metadata: { module, recordId, linked: true, deletedBy: actor.email } });
      res.json({ ok: true, linked: true });
      return;
    }
    await prisma.$transaction(async (tx) => {
      const logs = await tx.activityLog.findMany({ where: { actorId: target.id } });
      for (const log of logs) {
        const metadata = typeof log.metadata === "object" && log.metadata && !Array.isArray(log.metadata) ? { ...(log.metadata as Record<string, unknown>) } : {};
        metadata.deleted_actor_id = target.id;
        await tx.activityLog.update({ where: { id: log.id }, data: { actorId: null, metadata: metadata as Prisma.InputJsonValue } });
      }
      await tx.accountInvitation.deleteMany({ where: { userId: target.id } });
      await tx.passwordResetGrant.deleteMany({ where: { userId: target.id } });
      await tx.otpChallenge.deleteMany({ where: { userId: target.id } });
      await tx.inAppNotification.deleteMany({ where: { recipientId: target.id } });
      await tx.order.updateMany({ where: { assignedQaAdministratorId: recordId }, data: { assignedQaAdministratorId: null } });
      await tx.administratorProfile.deleteMany({ where: { userId: target.id } });
      await tx.employeeProfile.deleteMany({ where: { userId: target.id } });
      await tx.clientProfile.deleteMany({ where: { userId: target.id } });
      await tx.user.delete({ where: { id: target.id } });
    });
    await logActivity({ organizationId, actorId: actor.id, event: "user_status_changed", message: `Account deleted: ${module} by ${actor.email}`, metadata: { module, recordId, deletedBy: actor.email } });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Delete failed." });
  }
});

adminRouter.post("/records/employees/:id/remove", requirePermission("admin.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    if (actor.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "Only Super Admin can remove accounts." });
      return;
    }
    const employee = await prisma.employeeProfile.findFirst({
      where: { publicId: param(req, "id"), organizationId: orgOf(req) },
      include: { user: true },
    });
    if (!employee) throw new Error("Record not found.");
    if (employee.user.protectedAccount) throw new Error("The protected administrator account cannot be deleted.");
    if (employee.employmentStatus !== "deleted" && !employee.user.deletedAt) {
      throw new Error("Delete this account before removing it.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.timeLog.deleteMany({ where: { employeeId: employee.id } });
      await tx.creditLog.updateMany({ where: { employeeId: employee.id }, data: { employeeId: null } });
      await tx.task.updateMany({ where: { assignedEmployeeId: employee.id }, data: { assignedEmployeeId: null } });
      await tx.order.updateMany({ where: { assignedProducerId: employee.id }, data: { assignedProducerId: null } });
      await tx.order.updateMany({ where: { assignedAccountManagerId: employee.id }, data: { assignedAccountManagerId: null } });
      await tx.clientProfile.updateMany({ where: { assignedAccountManagerId: employee.id }, data: { assignedAccountManagerId: null } });
      await tx.subscription.updateMany({ where: { accountManagerId: employee.id }, data: { accountManagerId: null } });
      await tx.employeeProfile.updateMany({ where: { reportingManagerId: employee.id }, data: { reportingManagerId: null } });
      await tx.employeeProfile.delete({ where: { id: employee.id } });
      const [comments, administrator, client] = await Promise.all([
        tx.taskComment.count({ where: { authorId: employee.userId } }),
        tx.administratorProfile.count({ where: { userId: employee.userId } }),
        tx.clientProfile.count({ where: { userId: employee.userId } }),
      ]);
      if (!comments && !administrator && !client) {
        await tx.accountInvitation.deleteMany({ where: { userId: employee.userId } });
        await tx.passwordResetGrant.deleteMany({ where: { userId: employee.userId } });
        await tx.otpChallenge.deleteMany({ where: { userId: employee.userId } });
        await tx.inAppNotification.deleteMany({ where: { recipientId: employee.userId } });
        await tx.mfaRecoveryCode.deleteMany({ where: { userId: employee.userId } });
        await tx.user.delete({ where: { id: employee.userId } });
      }
    });
    await logActivity({ organizationId: orgOf(req), actorId: actor.id, event: "user_status_changed", message: `Employee removed: ${employee.publicId}`, metadata: { module: "employees", recordId: employee.publicId, removed: true } });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Remove failed." });
  }
});

adminRouter.post("/records/clients/:id/remove", requirePermission("admin.manage"), requireCsrf, async (req, res) => {
  try {
    const actor = currentUser(req);
    if (actor.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "Only Super Admin can remove accounts." });
      return;
    }
    const client = await prisma.clientProfile.findFirst({
      where: { publicId: param(req, "id"), organizationId: orgOf(req) },
      include: { user: true },
    });
    if (!client) throw new Error("Record not found.");
    if (client.user.protectedAccount) throw new Error("The protected administrator account cannot be deleted.");
    if (client.accountStatus !== "deleted" && !client.user.deletedAt) {
      throw new Error("Delete this account before removing it.");
    }
    await prisma.$transaction(async (tx) => {
      const orders = await tx.order.findMany({ where: { clientId: client.id }, select: { id: true } });
      const orderIds = orders.map((row) => row.id);
      const tasks = await tx.task.findMany({
        where: { OR: [{ clientId: client.id }, ...(orderIds.length ? [{ orderId: { in: orderIds } }] : [])] },
        select: { id: true },
      });
      const taskIds = tasks.map((row) => row.id);
      const deliverables = orderIds.length ? await tx.deliverable.findMany({ where: { orderId: { in: orderIds } }, select: { id: true } }) : [];
      const deliverableIds = deliverables.map((row) => row.id);
      const contracts = await tx.contract.findMany({ where: { clientId: client.id }, select: { id: true } });
      const contractIds = contracts.map((row) => row.id);
      if (orderIds.length || deliverableIds.length) {
        await tx.revisionRequest.deleteMany({
          where: {
            OR: [
              ...(orderIds.length ? [{ orderId: { in: orderIds } }] : []),
              ...(deliverableIds.length ? [{ deliverableId: { in: deliverableIds } }] : []),
            ],
          },
        });
      }
      if (orderIds.length) {
        await tx.deliverable.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.timeLog.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.creditLog.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.orderStatusHistory.deleteMany({ where: { orderId: { in: orderIds } } });
      }
      if (taskIds.length) {
        await tx.taskComment.deleteMany({ where: { taskId: { in: taskIds } } });
        await tx.taskStatusHistory.deleteMany({ where: { taskId: { in: taskIds } } });
        await tx.taskAssignmentHistory.deleteMany({ where: { taskId: { in: taskIds } } });
      }
      if (orderIds.length || taskIds.length || contractIds.length) {
        await tx.attachment.updateMany({
          where: {
            OR: [
              ...(orderIds.length ? [{ orderId: { in: orderIds } }] : []),
              ...(taskIds.length ? [{ taskId: { in: taskIds } }] : []),
              ...(contractIds.length ? [{ contractId: { in: contractIds } }] : []),
            ],
          },
          data: { orderId: null, taskId: null, contractId: null },
        });
      }
      if (taskIds.length) await tx.task.deleteMany({ where: { id: { in: taskIds } } });
      await tx.paymentRecord.deleteMany({ where: { clientId: client.id } });
      await tx.contract.deleteMany({ where: { clientId: client.id } });
      if (orderIds.length) await tx.order.deleteMany({ where: { id: { in: orderIds } } });
      await tx.subscriptionApplication.updateMany({ where: { clientId: client.id }, data: { clientId: null, subscriptionId: null } });
      await tx.subscription.deleteMany({ where: { clientId: client.id } });
      await tx.clientProfile.delete({ where: { id: client.id } });
      const [comments, administrator, employee] = await Promise.all([
        tx.taskComment.count({ where: { authorId: client.userId } }),
        tx.administratorProfile.count({ where: { userId: client.userId } }),
        tx.employeeProfile.count({ where: { userId: client.userId } }),
      ]);
      if (!comments && !administrator && !employee) {
        await tx.accountInvitation.deleteMany({ where: { userId: client.userId } });
        await tx.passwordResetGrant.deleteMany({ where: { userId: client.userId } });
        await tx.otpChallenge.deleteMany({ where: { userId: client.userId } });
        await tx.inAppNotification.deleteMany({ where: { recipientId: client.userId } });
        await tx.mfaRecoveryCode.deleteMany({ where: { userId: client.userId } });
        await tx.user.delete({ where: { id: client.userId } });
      }
    });
    await logActivity({ organizationId: orgOf(req), actorId: actor.id, event: "user_status_changed", message: `Client removed: ${client.publicId}`, metadata: { module: "clients", recordId: client.publicId, removed: true } });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Remove failed." });
  }
});

adminRouter.post("/deliverables/:id/release", requirePermission("order.manage"), requireCsrf, async (req, res) => {
  const row = await prisma.deliverable.findFirst({ where: { publicId: param(req, "id"), order: { organizationId: orgOf(req) } }, include: { order: { include: { client: { include: { user: { select: publicUserSelect } } } } } } });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const updated = await prisma.deliverable.update({ where: { id: row.id }, data: { releaseStatus: "released", clientVisible: true } });
  await notifyUser({
    organizationId: orgOf(req),
    recipientId: row.order.client.userId,
    workspace: "client",
    title: "Deliverable ready",
    message: `${row.title} is ready to download.`,
    actionUrl: "/client/deliverables",
    relatedPublicId: row.publicId,
    email: row.order.client.user.email,
    emailSubject: "Deliverable ready — Content Club",
    recipientName: row.order.client.user.firstName,
    renderedEmail: deliverableEmail({
      kind: "ready",
      recipientName: row.order.client.user.firstName || row.order.client.companyName,
      orderId: row.order.publicId,
      deliverableId: row.publicId,
      title: row.title,
      workspace: "client",
    }),
  });
  res.json(updated);
});
