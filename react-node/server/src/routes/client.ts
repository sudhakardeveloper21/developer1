import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireCsrf, requireRole } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { nextPublicId } from "../services/ids.js";
import { notifyOrgAdmins, notifyUser } from "../services/notify.js";
import { logActivity } from "../services/activity.js";
import { classifyUpload, resolveStoredPath, upload } from "../services/files.js";
import { clientReport } from "../services/reports.js";
import { csvBytes, invoicePdf, pdfBytes } from "../reports/export.js";
import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";

export const clientRouter = Router();
clientRouter.use(requireAuth);
clientRouter.use(requireRole("CLIENT"));

function clientOf(req: Parameters<typeof currentUser>[0]) {
  const user = currentUser(req);
  if (user.role !== "CLIENT" || !user.clientProfile) throw new Error("Client access only.");
  return { user, client: user.clientProfile };
}

clientRouter.get("/dashboard", async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const [subscription, tasks, orders, payments, contracts, notifications] = await Promise.all([
      prisma.subscription.findFirst({ where: { clientId: client.id }, include: { package: true }, orderBy: { createdAt: "desc" } }),
      prisma.task.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "desc" } }),
      prisma.order.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "desc" } }),
      prisma.paymentRecord.findMany({ where: { clientId: client.id } }),
      prisma.contract.findMany({ where: { clientId: client.id } }),
      prisma.inAppNotification.findMany({ where: { recipientId: user.id }, orderBy: { createdAt: "desc" }, take: 8 }),
    ]);
    const billed = payments.reduce((sum, row) => sum + Number(row.amount), 0);
    const received = payments.reduce((sum, row) => sum + Number(row.amountReceived), 0);
    res.json({
      clientName: `${user.firstName} ${user.lastName}`.trim(),
      businessName: client.companyName,
      subscription,
      activeTasks: tasks.filter((task) => !["completed", "cancelled"].includes(task.status)),
      completedTasks: tasks.filter((task) => task.status === "completed").length,
      activeOrders: orders.filter((order) => !["approved", "delivered"].includes(order.lifecycleStage)),
      orders,
      payments,
      contracts,
      notifications,
      billed,
      received,
      outstanding: Math.max(billed - received, 0),
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/packages", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.subscription.findMany({ where: { clientId: client.id }, include: { package: { include: { deliverables: true } } } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/orders", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.order.findMany({ where: { clientId: client.id }, include: { package: true }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/orders/:id", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const row = await prisma.order.findFirst({
      where: { publicId: param(req, "id"), clientId: client.id },
      include: { tasks: true, deliverables: { where: { clientVisible: true } }, attachments: { where: { clientVisible: true, deletedAt: null } }, statusHistory: true },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({ row });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/orders", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const body = z.object({ subscriptionId: z.string(), title: z.string().min(2), requirements: z.string().optional() }).parse(req.body);
    const subscription = await prisma.subscription.findFirst({
      where: { publicId: body.subscriptionId, clientId: client.id },
      include: { package: { include: { deliverables: true } } },
    });
    if (!subscription) throw new Error("Select your assigned package.");
    const order = await prisma.order.create({
      data: {
        publicId: await nextPublicId("ORD"),
        title: body.title,
        organizationId: client.organizationId,
        clientId: client.id,
        serviceId: subscription.package.serviceId,
        packageId: subscription.packageId,
        packageSnapshotName: subscription.packageSnapshotName || subscription.package.name,
        packageSnapshotPrice: subscription.agreedPrice,
        requirements: body.requirements || "",
        referenceLinks: "",
        lifecycleStage: "requested",
        subtotal: subscription.agreedPrice,
        gstAmount: subscription.gstAmount,
        total: Number(subscription.agreedPrice) + Number(subscription.gstAmount),
        revisionsAllowed: subscription.package.revisionsIncluded,
        turnaroundSnapshot: subscription.package.turnaroundDays,
        creditBudgetSnapshot: subscription.package.aiCreditBudget,
        deliverablesSnapshot: subscription.deliverablesSnapshot as object,
        createdById: user.id,
      },
    });
    await notifyOrgAdmins(client.organizationId, "New order request", `${order.publicId} was submitted for review.`, { relatedPublicId: order.publicId, actionUrl: `/admin/orders/${order.publicId}` });
    res.status(201).json(order);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

clientRouter.get("/tasks", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.task.findMany({ where: { clientId: client.id }, include: { order: true }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/tasks/:id", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const row = await prisma.task.findFirst({
      where: { publicId: param(req, "id"), clientId: client.id },
      include: { order: true, comments: { where: { internal: false }, include: { author: true } }, attachments: { where: { clientVisible: true, deletedAt: null } }, statusHistory: true },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({ row, canReview: row.status === "review" });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/tasks", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const body = z.object({ orderId: z.string(), title: z.string().min(2), description: z.string().min(2), priority: z.string().optional(), contentType: z.string().optional() }).parse(req.body);
    const order = await prisma.order.findFirst({ where: { publicId: body.orderId, clientId: client.id } });
    if (!order) throw new Error("Order not found.");
    const task = await prisma.task.create({
      data: {
        publicId: await nextPublicId("TSK"),
        organizationId: client.organizationId,
        orderId: order.id,
        clientId: client.id,
        serviceId: order.serviceId,
        title: body.title,
        description: body.description,
        targetAudience: "",
        contentObjective: "",
        referenceLinks: "",
        brandGuidelines: "",
        specialInstructions: "",
        internalNotes: "",
        priority: body.priority || "medium",
        contentType: body.contentType || "",
        createdById: user.id,
      },
    });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, toStatus: "submitted", actorId: user.id } });
    await notifyOrgAdmins(client.organizationId, `New client task ${task.publicId}`, task.title, { relatedPublicId: task.publicId, actionUrl: `/admin/tasks/${task.publicId}` });
    await notifyUser({ organizationId: client.organizationId, recipientId: user.id, workspace: "client", title: "Task submitted", message: `We received your task ${task.publicId}.`, relatedPublicId: task.publicId });
    await logActivity({ organizationId: client.organizationId, actorId: user.id, event: "task_created", message: task.publicId });
    res.status(201).json(task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Create failed." });
  }
});

clientRouter.post("/tasks/:id/approve", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!task || task.status !== "review") throw new Error("Task is not in client review.");
    await prisma.task.update({ where: { id: task.id }, data: { status: "completed" } });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: "review", toStatus: "completed", actorId: user.id } });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Action failed." });
  }
});

clientRouter.post("/tasks/:id/revision", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!task || task.status !== "review") throw new Error("Task is not in client review.");
    const note = String(req.body.note || "Please revise per client comments.");
    await prisma.task.update({ where: { id: task.id }, data: { status: "in_production", description: `${task.description}\n\n[Client revision] ${note}`.trim() } });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: "review", toStatus: "in_production", note, actorId: user.id } });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Action failed." });
  }
});

clientRouter.get("/approvals", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.task.findMany({ where: { clientId: client.id, status: "review" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/deliverables", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.deliverable.findMany({ where: { order: { clientId: client.id }, clientVisible: true }, include: { order: true } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/deliverables/:id/revision", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const deliverable = await prisma.deliverable.findFirst({
      where: { publicId: param(req, "id"), clientVisible: true, order: { clientId: client.id } },
      include: { order: true },
    });
    if (!deliverable) throw new Error("This file is not released to you.");
    const feedback = String(req.body.feedback || "").trim();
    if (!feedback) throw new Error("Describe the revision you need.");
    const extra = deliverable.order.revisionsUsed >= deliverable.order.revisionsAllowed;
    const revision = await prisma.revisionRequest.create({
      data: {
        orderId: deliverable.orderId,
        deliverableId: deliverable.id,
        requestedById: user.id,
        feedback,
        extraPurchaseRequested: extra,
      },
    });
    await prisma.deliverable.update({ where: { id: deliverable.id }, data: { releaseStatus: "revision_requested" } });
    await prisma.order.update({ where: { id: deliverable.orderId }, data: { revisionsUsed: { increment: 1 } } });
    await notifyOrgAdmins(client.organizationId, "Revision requested", `${deliverable.publicId}: ${feedback}`, { relatedPublicId: deliverable.publicId, actionUrl: "/admin/deliverables" });
    res.status(201).json(revision);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Revision failed." });
  }
});

clientRouter.get("/deliverables/:id/download", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const row = await prisma.deliverable.findFirst({ where: { publicId: param(req, "id"), clientVisible: true, order: { clientId: client.id } } });
    if (!row?.storedPath) {
      res.status(404).json({ error: "This file is not released to you." });
      return;
    }
    const filePath = resolveStoredPath(row.storedPath);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: "This file is not released to you." });
      return;
    }
    res.download(filePath, row.originalFilename || `${row.publicId}`);
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/payments", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.paymentRecord.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/payments/:id/invoice", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const payment = await prisma.paymentRecord.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!payment) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const pdf = await invoicePdf({
      publicId: payment.publicId,
      clientName: client.companyName,
      amount: Number(payment.amount).toFixed(2),
      gstAmount: Number(payment.gstAmount).toFixed(2),
      amountReceived: Number(payment.amountReceived).toFixed(2),
      status: payment.status,
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${payment.publicId}.pdf"`);
    res.send(pdf);
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/contracts", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.contract.findMany({ where: { clientId: client.id } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/contracts/:id/download", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const contract = await prisma.contract.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!contract?.documentPath) {
      res.status(403).json({ error: "You cannot download this contract." });
      return;
    }
    const filePath = resolveStoredPath(contract.documentPath);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: "Contract file not found." });
      return;
    }
    res.download(filePath, `${contract.publicId}.pdf`);
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/contracts/:id/acknowledge", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const contract = await prisma.contract.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!contract) throw new Error("Not found.");
    res.json(await prisma.contract.update({ where: { id: contract.id }, data: { acknowledgedAt: new Date(), acknowledgedById: user.id, documentStatus: "accepted" } }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Action failed." });
  }
});

clientRouter.get("/reports", async (req, res) => {
  try {
    const report = await clientReport(currentUser(req), String(req.query.kind || "monthly"), String(req.query.from || ""), String(req.query.to || ""), String(req.query.status || ""));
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
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/notifications", async (req, res) => {
  res.json({ rows: await prisma.inAppNotification.findMany({ where: { recipientId: currentUser(req).id }, orderBy: { createdAt: "desc" } }) });
});

clientRouter.post("/notifications/read-all", requireCsrf, async (req, res) => {
  await prisma.inAppNotification.updateMany({ where: { recipientId: currentUser(req).id, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

clientRouter.post("/notifications/:id/read", requireCsrf, async (req, res) => {
  const row = await prisma.inAppNotification.findFirst({ where: { id: param(req, "id"), recipientId: currentUser(req).id } });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json(await prisma.inAppNotification.update({ where: { id: row.id }, data: { readAt: row.readAt || new Date() } }));
});

clientRouter.post("/orders/:id/requirements", requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!order || !req.file) throw new Error("No file selected.");
    const category = classifyUpload(req.file.originalname, req.file.size);
    const attachment = await prisma.attachment.create({
      data: {
        organizationId: client.organizationId,
        orderId: order.id,
        purpose: "client_requirement",
        category,
        clientVisible: true,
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

clientRouter.get("/profile", async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    res.json({ user: { email: user.email, firstName: user.firstName, lastName: user.lastName, phone: user.phone }, client });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/profile", requireCsrf, async (req, res) => {
  try {
    const { client } = clientOf(req);
    const body = z.object({
      companyName: z.string().optional(),
      industry: z.string().optional(),
      website: z.string().optional(),
      city: z.string().optional(),
      gstNumber: z.string().optional(),
      whatsapp: z.string().optional(),
      billingAddress: z.string().optional(),
    }).parse(req.body);
    res.json(await prisma.clientProfile.update({ where: { id: client.id }, data: body }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

clientRouter.get("/settings", async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    res.json({
      email: user.email,
      companyName: client.companyName,
      industry: client.industry,
      website: client.website,
      city: client.city,
      gstNumber: client.gstNumber,
      whatsapp: client.whatsapp,
      billingAddress: client.billingAddress,
      notifications: await prisma.inAppNotification.count({ where: { recipientId: user.id, readAt: null } }),
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/support", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const organization = await prisma.organization.findUnique({ where: { id: client.organizationId } });
    res.json({
      organization: organization?.name || "Urban Nexus",
      contactEmail: organization?.contactEmail || "",
      contactPhone: organization?.contactPhone || "",
      message: "Contact the Urban Nexus studio team about your package, orders or deliverables.",
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/catalog", async (_req, res) => {
  const { publicCatalog } = await import("../services/catalog.js");
  res.json({ packages: await publicCatalog() });
});
