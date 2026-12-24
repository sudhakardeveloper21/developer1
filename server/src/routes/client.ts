import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireCsrf, requireRole } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { nextPublicId } from "../services/ids.js";
import { notifyOrgAdmins, notifyUser } from "../services/notify.js";
import { contractEmail, deliverableEmail, orderEmail, taskEmail } from "../email/templates.js";
import { sendRenderedMail } from "../services/mail.js";
import { logActivity } from "../services/activity.js";
import { classifyUpload, resolveStoredPath, upload } from "../services/files.js";
import { clientReport } from "../services/reports.js";
import { csvBytes, invoicePdf, pdfBytes } from "../reports/export.js";
import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { clientAnalytics } from "../services/analytics.js";
import { saveTaskUploads, uploadedFiles } from "../services/taskFiles.js";
import { publicUserSelect } from "../auth/publicUser.js";
import { assertClientRevisionAvailable, clientRevisionLimit } from "../services/revisions.js";
import { clientOrderStageFromTasks, clientSafeTask } from "../services/clientProgress.js";

export const clientRouter = Router();
clientRouter.use(requireAuth);
clientRouter.use(requireRole("CLIENT"));

function clientOf(req: Parameters<typeof currentUser>[0]) {
  const user = currentUser(req);
  if (user.role !== "CLIENT" || !user.clientProfile) throw new Error("Client access only.");
  return { user, client: user.clientProfile };
}

clientRouter.get("/analytics", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json(await clientAnalytics(client.id, client.organizationId, req.query as Record<string, string>));
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/dashboard", async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const [subscription, subscriptions, tasks, orders, payments, contracts, notifications, deliverables, accountManager] = await Promise.all([
      prisma.subscription.findFirst({ where: { clientId: client.id }, include: { package: { include: { deliverables: true } } }, orderBy: { createdAt: "desc" } }),
      prisma.subscription.findMany({ where: { clientId: client.id }, include: { package: { include: { deliverables: true } } }, orderBy: { createdAt: "desc" } }),
      prisma.task.findMany({ where: { clientId: client.id }, include: { statusHistory: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } }),
      prisma.order.findMany({ where: { clientId: client.id }, include: { package: true, subscription: true, tasks: { include: { statusHistory: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } }),
      prisma.paymentRecord.findMany({ where: { clientId: client.id } }),
      prisma.contract.findMany({ where: { clientId: client.id } }),
      prisma.inAppNotification.findMany({ where: { recipientId: user.id }, orderBy: { createdAt: "desc" }, take: 8 }),
      prisma.deliverable.findMany({ where: { order: { clientId: client.id }, clientVisible: true }, orderBy: { createdAt: "desc" } }),
      client.assignedAccountManagerId ? prisma.employeeProfile.findUnique({ where: { id: client.assignedAccountManagerId }, include: { user: { select: publicUserSelect } } }) : Promise.resolve(null),
    ]);
    const billed = payments.reduce((sum, row) => sum + Number(row.amount), 0);
    const received = payments.reduce((sum, row) => sum + Number(row.amountReceived), 0);
    res.json({
      clientName: `${user.firstName} ${user.lastName}`.trim(),
      businessName: client.companyName,
      companyLogo: client.companyLogo ? `/api/files/logo/${client.id}?v=${Date.now()}` : "",
      profileImage: user.profileImage ? `/api/files/profile/${user.id}?v=${user.updatedAt.getTime()}` : "",
      subscription,
      subscriptions,
      activeTasks: tasks.filter((task) => !["completed", "cancelled"].includes(task.status)).map((task) => clientSafeTask(task)),
      completedTasks: tasks.filter((task) => task.status === "completed").length,
      activeOrders: orders.filter((order) => !["approved", "delivered"].includes(order.lifecycleStage)),
      orders: orders.map((order) => ({
        ...order,
        revisionsAllowed: clientRevisionLimit(order.revisionsAllowed),
        workflowStage: clientOrderStageFromTasks(order.workflowStage, order.tasks),
        tasks: order.tasks.map((task) => clientSafeTask(task)),
      })),
      payments,
      contracts,
      notifications,
      billed,
      received,
      outstanding: Math.max(billed - received, 0),
      pendingApprovals: tasks.filter((task) => ["review", "submitted_to_client"].includes(task.status)).length,
      completedDeliverables: deliverables.filter((row) => row.releaseStatus === "released").length,
      deliverables,
      accountManager: accountManager ? { name: `${accountManager.user.firstName} ${accountManager.user.lastName}`.trim(), email: accountManager.user.email } : null,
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
    const rows = await prisma.order.findMany({ where: { clientId: client.id }, include: { package: true, subscription: true, tasks: { include: { statusHistory: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } });
    res.json({
      rows: rows.map((row) => ({
        ...row,
        revisionsAllowed: clientRevisionLimit(row.revisionsAllowed),
        workflowStage: clientOrderStageFromTasks(row.workflowStage, row.tasks),
        tasks: row.tasks.map((task) => clientSafeTask(task)),
      })),
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/orders/:id", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const row = await prisma.order.findFirst({
      where: { publicId: param(req, "id"), clientId: client.id },
      include: { tasks: { include: { statusHistory: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } }, deliverables: { where: { clientVisible: true } }, attachments: { where: { clientVisible: true, deletedAt: null } }, statusHistory: true, package: { include: { deliverables: true } }, subscription: true },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({
      row: {
        ...row,
        revisionsAllowed: clientRevisionLimit(row.revisionsAllowed),
        workflowStage: clientOrderStageFromTasks(row.workflowStage, row.tasks),
        tasks: row.tasks.map((task) => clientSafeTask(task)),
      },
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/orders/:id/revision", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const order = await prisma.order.findFirst({
      where: { publicId: param(req, "id"), clientId: client.id },
      include: { tasks: { include: { assignedEmployee: true } } },
    });
    if (!order) throw new Error("Order not found.");
    const reviewTasks = order.tasks.filter((task) => ["review", "submitted_to_client"].includes(task.status));
    if (!reviewTasks.length) throw new Error("No files are waiting for your review.");
    assertClientRevisionAvailable(order.revisionsUsed, order.revisionsAllowed);
    const note = String(req.body.note || "Please revise per client comments.");
    for (const task of reviewTasks) {
      await prisma.task.update({ where: { id: task.id }, data: { status: "rejected" } });
      await prisma.taskComment.create({ data: { taskId: task.id, authorId: user.id, body: `Client revision: ${note}`, internal: false } });
      await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: task.status, toStatus: "rejected", note, actorId: user.id } });
    }
    await prisma.order.update({ where: { id: order.id }, data: { revisionsUsed: { increment: 1 }, workflowStage: "production" } });
    await notifyOrgAdmins(client.organizationId, `Client requested revision ${order.publicId}`, note, {
      relatedPublicId: order.publicId,
      actionUrl: `/admin/orders/${order.publicId}`,
    });
    res.json({ ok: true, revisionsUsed: order.revisionsUsed + 1, revisionsAllowed: clientRevisionLimit(order.revisionsAllowed) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Revision failed." });
  }
});

clientRouter.post("/orders", requireCsrf, upload.array("files", 8), async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const body = z.object({
      subscriptionId: z.string(),
      title: z.string().min(2),
      description: z.string().optional(),
      requirements: z.string().optional(),
      referenceLinks: z.string().optional(),
      expectedDeliveryDate: z.string().optional(),
    }).parse(req.body);
    const subscription = await prisma.subscription.findFirst({
      where: { publicId: body.subscriptionId, clientId: client.id, organizationId: client.organizationId },
      include: { package: { include: { deliverables: true } } },
    });
    if (!subscription) throw new Error("Select your assigned package.");
    const requirements = [body.description, body.requirements].filter(Boolean).join("\n\n");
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
        requirements: requirements || "",
        referenceLinks: body.referenceLinks || "",
        expectedDeliveryDate: body.expectedDeliveryDate ? new Date(body.expectedDeliveryDate) : null,
        lifecycleStage: "requested",
        orderStatus: "pending",
        subtotal: subscription.agreedPrice,
        gstAmount: subscription.gstAmount,
        total: Number(subscription.agreedPrice) + Number(subscription.gstAmount),
        revisionsAllowed: clientRevisionLimit(subscription.package.revisionsIncluded),
        turnaroundSnapshot: subscription.package.turnaroundDays,
        creditBudgetSnapshot: subscription.package.aiCreditBudget,
        deliverablesSnapshot: subscription.deliverablesSnapshot as object,
        createdById: user.id,
      },
    });
    for (const file of uploadedFiles(req)) {
      const category = classifyUpload(file.originalname, file.size);
      await prisma.attachment.create({
        data: {
          organizationId: client.organizationId,
          orderId: order.id,
          purpose: "client_requirement",
          category,
          clientVisible: true,
          originalFilename: file.originalname,
          storedPath: file.path,
          fileSize: file.size,
          contentType: file.mimetype,
          uploadedById: user.id,
        },
      });
    }
    await notifyOrgAdmins(client.organizationId, "New order request", `${order.publicId} was submitted for review.`, {
      relatedPublicId: order.publicId,
      actionUrl: `/admin/orders/${order.publicId}`,
      renderedEmail: orderEmail({
        kind: "created",
        clientName: client.companyName,
        orderId: order.publicId,
        serviceName: order.packageSnapshotName,
        orderDate: order.createdAt,
        amount: Number(order.total),
        status: order.workflowStage,
        workspace: "admin",
      }),
    });
    await notifyUser({
      organizationId: client.organizationId,
      recipientId: user.id,
      workspace: "client",
      title: `Order created ${order.publicId}`,
      message: `${order.title} was submitted.`,
      relatedPublicId: order.publicId,
      actionUrl: `/client/orders/${order.publicId}`,
      email: user.email,
      emailSubject: `Order ${order.publicId} created — Content Club`,
      recipientName: user.firstName,
      renderedEmail: orderEmail({
        kind: "created",
        clientName: user.firstName || client.companyName,
        orderId: order.publicId,
        serviceName: order.packageSnapshotName,
        orderDate: order.createdAt,
        amount: Number(order.total),
        status: order.workflowStage,
      }),
    });
    res.status(201).json(order);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

clientRouter.get("/tasks", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const rows = await prisma.task.findMany({ where: { clientId: client.id }, include: { order: true, statusHistory: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } });
    res.json({ rows: rows.map((row) => clientSafeTask(row)) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/tasks/:id", async (req, res) => {
  try {
    const { client } = clientOf(req);
    const row = await prisma.task.findFirst({
      where: { publicId: param(req, "id"), clientId: client.id },
      include: { order: true, comments: { where: { internal: false }, include: { author: { select: publicUserSelect } } }, attachments: { where: { clientVisible: true, deletedAt: null } }, statusHistory: true },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({
      row: {
        ...clientSafeTask(row),
        order: row.order ? { publicId: row.order.publicId, title: row.order.title } : null,
        comments: row.comments,
        attachments: row.attachments,
        referenceLinks: row.referenceLinks,
      },
      canReview: ["review", "submitted_to_client"].includes(row.status),
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.post("/tasks", requireCsrf, async (_req, res) => {
  res.status(403).json({ error: "Clients do not create tasks." });
});

clientRouter.post("/tasks/:id/approve", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), clientId: client.id }, include: { assignedEmployee: true } });
    if (!task || !["review", "submitted_to_client"].includes(task.status)) throw new Error("Task is not in client review.");
    await prisma.task.update({ where: { id: task.id }, data: { status: "completed" } });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: task.status, toStatus: "approved", actorId: user.id } });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: "approved", toStatus: "completed", actorId: user.id } });
    await notifyOrgAdmins(client.organizationId, `Client approved ${task.publicId}`, task.title, {
      relatedPublicId: task.publicId,
      actionUrl: `/admin/tasks/${task.publicId}`,
      renderedEmail: taskEmail({
        kind: "approved",
        recipientName: "Admin",
        taskId: task.publicId,
        title: task.title,
        counterpartName: client.companyName,
        status: "completed",
        nextAction: "No further action is required.",
        workspace: "admin",
      }),
    });
    if (task.assignedEmployee) {
      const employeeUser = await prisma.user.findUnique({ where: { id: task.assignedEmployee.userId } });
      await notifyUser({
        organizationId: client.organizationId,
        recipientId: task.assignedEmployee.userId,
        workspace: "employee",
        title: `Client approved ${task.publicId}`,
        message: `${task.title} was approved and completed.`,
        relatedPublicId: task.publicId,
        actionUrl: `/employee/tasks/${task.publicId}`,
        email: employeeUser?.email,
        emailSubject: `Client approved ${task.publicId}`,
        recipientName: employeeUser?.firstName,
        renderedEmail: taskEmail({
          kind: "completed",
          recipientName: employeeUser?.firstName || task.assignedEmployee.publicId,
          taskId: task.publicId,
          title: task.title,
          status: "completed",
          nextAction: "No further action is required.",
          workspace: "employee",
        }),
      });
    }
    await logActivity({ organizationId: client.organizationId, actorId: user.id, event: "task_completed", message: task.publicId });
    res.json({ ok: true, status: "completed" });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Action failed." });
  }
});

clientRouter.post("/tasks/:id/revision", requireCsrf, async (req, res) => {
  try {
    const { user, client } = clientOf(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), clientId: client.id }, include: { assignedEmployee: true, order: true } });
    if (!task || !["review", "submitted_to_client"].includes(task.status)) throw new Error("Task is not in client review.");
    assertClientRevisionAvailable(task.order.revisionsUsed, task.order.revisionsAllowed);
    const note = String(req.body.note || "Please revise per client comments.");
    await prisma.task.update({ where: { id: task.id }, data: { status: "rejected" } });
    await prisma.order.update({ where: { id: task.orderId }, data: { revisionsUsed: { increment: 1 } } });
    await prisma.taskComment.create({ data: { taskId: task.id, authorId: user.id, body: `Client revision: ${note}`, internal: false } });
    await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: task.status, toStatus: "rejected", note, actorId: user.id } });
    await notifyOrgAdmins(client.organizationId, `Client requested revision ${task.publicId}`, note, {
      relatedPublicId: task.publicId,
      actionUrl: `/admin/tasks/${task.publicId}`,
      renderedEmail: taskEmail({
        kind: "corrections",
        recipientName: "Admin",
        taskId: task.publicId,
        title: task.title,
        counterpartName: client.companyName,
        status: "rejected",
        nextAction: "Review the client revision request.",
        workspace: "admin",
      }),
    });
    if (task.assignedEmployee) {
      const employeeUser = await prisma.user.findUnique({ where: { id: task.assignedEmployee.userId } });
      await notifyUser({
        organizationId: client.organizationId,
        recipientId: task.assignedEmployee.userId,
        workspace: "employee",
        title: `Revision requested ${task.publicId}`,
        message: note,
        relatedPublicId: task.publicId,
        actionUrl: `/employee/tasks/${task.publicId}`,
        email: employeeUser?.email,
        emailSubject: `Revision requested ${task.publicId}`,
        recipientName: employeeUser?.firstName,
        renderedEmail: taskEmail({
          kind: "corrections",
          recipientName: employeeUser?.firstName || task.assignedEmployee.publicId,
          taskId: task.publicId,
          title: task.title,
          status: "rejected",
          nextAction: "Review the client comments and resubmit the work.",
          workspace: "employee",
        }),
      });
    }
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Action failed." });
  }
});

clientRouter.get("/approvals", async (req, res) => {
  try {
    const { client } = clientOf(req);
    res.json({ rows: await prisma.task.findMany({ where: { clientId: client.id, status: { in: ["review", "submitted_to_client"] } } }) });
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
    assertClientRevisionAvailable(deliverable.order.revisionsUsed, deliverable.order.revisionsAllowed);
    const extra = false;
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
    await notifyOrgAdmins(client.organizationId, "Revision requested", `${deliverable.publicId}: ${feedback}`, {
      relatedPublicId: deliverable.publicId,
      actionUrl: "/admin/deliverables",
      renderedEmail: deliverableEmail({
        kind: "ready",
        recipientName: "Admin",
        deliverableId: deliverable.publicId,
        orderId: deliverable.order.publicId,
        title: deliverable.title,
        workspace: "admin",
      }),
    });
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
    const rows = await prisma.paymentRecord.findMany({
      where: { clientId: client.id },
      include: { order: true, subscription: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      rows: rows.map((row) => ({
        ...row,
        packageSnapshotName: row.subscription?.packageSnapshotName || row.order?.packageSnapshotName || "",
        orderPublicId: row.order?.publicId || "",
      })),
    });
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
    const updated = await prisma.contract.update({ where: { id: contract.id }, data: { acknowledgedAt: new Date(), acknowledgedById: user.id, documentStatus: "accepted" } });
    await sendRenderedMail(user.email, contractEmail({
      kind: "acknowledged",
      clientName: user.firstName || client.companyName,
      contractId: updated.publicId,
      title: updated.title,
      date: updated.acknowledgedAt,
      status: updated.documentStatus || updated.status,
    }));
    res.json(updated);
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

clientRouter.post("/orders/:id/brief", requireCsrf, async (req, res) => {
  try {
    const { client } = clientOf(req);
    const body = z.object({
      requirements: z.string().optional(),
      referenceLinks: z.string().optional(),
    }).parse(req.body);
    const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), clientId: client.id } });
    if (!order) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        requirements: body.requirements ?? order.requirements,
        referenceLinks: body.referenceLinks ?? order.referenceLinks,
      },
    });
    res.json({ row: updated });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Unable to save brief." });
  }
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
      organization: "Content Club by Urban Nexus",
      contactEmail: organization?.contactEmail || process.env.SUPPORT_EMAIL || "",
      contactPhone: organization?.contactPhone || process.env.SUPPORT_PHONE || "",
      whatsapp: organization?.contactPhone || process.env.SUPPORT_WHATSAPP || process.env.SUPPORT_PHONE || "",
      message: "Message the Content Club team. We reply within one working day.",
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

clientRouter.get("/catalog", async (_req, res) => {
  const { publicCatalog } = await import("../services/catalog.js");
  res.json({ packages: await publicCatalog() });
});
