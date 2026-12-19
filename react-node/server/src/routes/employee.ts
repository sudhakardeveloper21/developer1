import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireCsrf, requireRole } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { classifyUpload, upload } from "../services/files.js";
import { permittedOrderStages } from "../services/workflow.js";
import { nextPublicId } from "../services/ids.js";
import { hasPermission, seesAssignedWorkOnly, type Role } from "../auth/permissions.js";
import { notifyUser } from "../services/notify.js";

export const employeeRouter = Router();
employeeRouter.use(requireAuth);
employeeRouter.use(requireRole("STUDIO_MANAGER", "SALES_EXECUTIVE", "ACCOUNT_MANAGER", "PRODUCER", "QUALITY_ANALYST"));

function employeeOf(req: Parameters<typeof currentUser>[0]) {
  const user = currentUser(req);
  if (!user.employeeProfile) throw new Error("Employee access only.");
  return { user, employee: user.employeeProfile };
}

function taskScope(user: ReturnType<typeof currentUser>, employeeId: string, organizationId: string) {
  if (seesAssignedWorkOnly(user.role as Role)) return { assignedEmployeeId: employeeId };
  return { organizationId };
}

function orderScope(user: ReturnType<typeof currentUser>, employeeId: string, organizationId: string) {
  if (user.role === "ACCOUNT_MANAGER") {
    return {
      organizationId,
      OR: [{ assignedAccountManagerId: employeeId }, { client: { assignedAccountManagerId: employeeId } }],
    };
  }
  if (seesAssignedWorkOnly(user.role as Role)) {
    return {
      organizationId,
      OR: [{ assignedProducerId: employeeId }, { tasks: { some: { assignedEmployeeId: employeeId } } }],
    };
  }
  return { organizationId };
}

employeeRouter.get("/dashboard", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const tasks = await prisma.task.findMany({ where: taskScope(user, employee.id, employee.organizationId), include: { client: true, order: true }, orderBy: { createdAt: "desc" } });
    res.json({
      tasks,
      open: tasks.filter((task) => !["completed", "cancelled"].includes(task.status)).length,
      review: tasks.filter((task) => task.status === "review").length,
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/tasks", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json({ rows: await prisma.task.findMany({ where: taskScope(user, employee.id, employee.organizationId), include: { client: true, order: true }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/tasks/:id", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const row = await prisma.task.findFirst({
      where: {
        publicId: param(req, "id"),
        ...(seesAssignedWorkOnly(user.role as Role)
          ? {
              OR: [
                { assignedEmployeeId: employee.id },
                ...(user.role === "QUALITY_ANALYST" ? [{ status: "review", organizationId: employee.organizationId }] : []),
              ],
            }
          : { organizationId: employee.organizationId }),
      },
      include: { client: true, order: true, comments: { include: { author: true } }, attachments: { where: { deletedAt: null } }, statusHistory: true },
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

employeeRouter.post("/tasks/:id", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const task = await prisma.task.findFirst({
      where: {
        publicId: param(req, "id"),
        ...(hasPermission(user.role as Role, "task.manage") ? { organizationId: employee.organizationId } : { assignedEmployeeId: employee.id }),
      },
    });
    if (!task) throw new Error("Not found.");
    const body = z.object({ status: z.string().optional(), description: z.string().optional() }).parse(req.body);
    if (body.status && body.status !== task.status) {
      await prisma.taskStatusHistory.create({ data: { taskId: task.id, fromStatus: task.status, toStatus: body.status, actorId: user.id } });
    }
    res.json(await prisma.task.update({ where: { id: task.id }, data: body }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

employeeRouter.post("/tasks/:id/comments", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const task = await prisma.task.findFirst({
      where: {
        publicId: param(req, "id"),
        ...(hasPermission(user.role as Role, "task.manage") ? { organizationId: employee.organizationId } : { assignedEmployeeId: employee.id }),
      },
    });
    if (!task) throw new Error("Not found.");
    const body = z.object({ body: z.string().min(1), internal: z.boolean().optional() }).parse(req.body);
    res.status(201).json(await prisma.taskComment.create({ data: { taskId: task.id, authorId: user.id, body: body.body, internal: Boolean(body.internal) } }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Comment failed." });
  }
});

employeeRouter.get("/orders/:id", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const row = await prisma.order.findFirst({
      where: {
        publicId: param(req, "id"),
        ...orderScope(user, employee.id, employee.organizationId),
      },
      include: { client: true, tasks: true, deliverables: true, timeLogs: true, creditLogs: true, statusHistory: true, attachments: { where: { deletedAt: null } } },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({ row, nextStages: permittedOrderStages(currentUser(req).role, row.workflowStage) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/orders", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json({
      rows: await prisma.order.findMany({
        where: orderScope(user, employee.id, employee.organizationId),
        include: { client: true },
        orderBy: { createdAt: "desc" },
      }),
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.post("/orders/:id/transition", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const order = await prisma.order.findFirst({
      where: { publicId: param(req, "id"), ...orderScope(user, employee.id, employee.organizationId) },
    });
    if (!order) throw new Error("Not found.");
    const toStage = String(req.body.toStage || "");
    if (!permittedOrderStages(user.role, order.workflowStage).includes(toStage)) throw new Error("Invalid transition.");
    await prisma.order.update({ where: { id: order.id }, data: { workflowStage: toStage, orderStatus: toStage === "completed" ? "completed" : order.orderStatus } });
    await prisma.orderStatusHistory.create({ data: { orderId: order.id, fromStage: order.workflowStage, toStage, actorId: user.id } });
    const client = await prisma.clientProfile.findUnique({ where: { id: order.clientId }, include: { user: true } });
    if (client) {
      await notifyUser({
        organizationId: employee.organizationId,
        recipientId: client.userId,
        workspace: "client",
        title: "Order update",
        message: `${order.publicId} moved to ${toStage.replace(/_/g, " ")}.`,
        actionUrl: `/client/orders/${order.publicId}`,
        relatedPublicId: order.publicId,
        email: client.user.email,
        emailSubject: "Order update — Content Club",
      });
    }
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Transition failed." });
  }
});

employeeRouter.post("/orders/:id/time", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), ...orderScope(user, employee.id, employee.organizationId) } });
    if (!order) throw new Error("Not found.");
    res.status(201).json(await prisma.timeLog.create({ data: { orderId: order.id, employeeId: employee.id, minutes: Number(req.body.minutes || 0), note: String(req.body.note || "") } }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Log failed." });
  }
});

employeeRouter.post("/orders/:id/credits", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const order = await prisma.order.findFirst({ where: { publicId: param(req, "id"), ...orderScope(user, employee.id, employee.organizationId) } });
    if (!order) throw new Error("Not found.");
    const credits = Number(req.body.credits || 0);
    const row = await prisma.creditLog.create({ data: { orderId: order.id, employeeId: employee.id, credits, note: String(req.body.note || "") } });
    const used = await prisma.creditLog.aggregate({ where: { orderId: order.id }, _sum: { credits: true } });
    if ((used._sum.credits || 0) > order.creditBudgetSnapshot) {
      await prisma.order.update({ where: { id: order.id }, data: { creditAlert: true } });
    }
    res.status(201).json(row);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Log failed." });
  }
});

employeeRouter.get("/production", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json({ rows: await prisma.task.findMany({ where: { ...taskScope(user, employee.id, employee.organizationId), status: { in: ["submitted", "in_production", "review"] } }, include: { client: true } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/calendar", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json({ rows: await prisma.task.findMany({ where: { ...taskScope(user, employee.id, employee.organizationId), expectedDeliveryDate: { not: null } }, orderBy: { expectedDeliveryDate: "asc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.post("/deliverables", requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const order = await prisma.order.findFirst({
      where: { publicId: String(req.body.orderId), ...orderScope(user, employee.id, employee.organizationId) },
    });
    if (!order) throw new Error("Order not found.");
    if (req.file) classifyUpload(req.file.originalname, req.file.size);
    const deliverable = await prisma.deliverable.create({
      data: {
        publicId: await nextPublicId("DEL"),
        orderId: order.id,
        title: String(req.body.title || "Deliverable"),
        storedPath: req.file?.path || "",
        originalFilename: req.file?.originalname || "",
        uploadedById: user.id,
      },
    });
    res.status(201).json(deliverable);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Upload failed." });
  }
});

employeeRouter.get("/time-logs", async (req, res) => {
  try {
    const { employee } = employeeOf(req);
    res.json({ rows: await prisma.timeLog.findMany({ where: { employeeId: employee.id }, include: { order: true }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/credit-logs", async (req, res) => {
  try {
    const { employee } = employeeOf(req);
    res.json({ rows: await prisma.creditLog.findMany({ where: { employeeId: employee.id }, include: { order: true }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/deliverables", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json({ rows: await prisma.deliverable.findMany({ where: { order: orderScope(user, employee.id, employee.organizationId) }, include: { order: true } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/revisions", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json({ rows: await prisma.revisionRequest.findMany({ where: { order: orderScope(user, employee.id, employee.organizationId) }, include: { deliverable: true, order: true } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/notifications", async (req, res) => {
  res.json({ rows: await prisma.inAppNotification.findMany({ where: { recipientId: currentUser(req).id }, orderBy: { createdAt: "desc" } }) });
});

employeeRouter.post("/notifications/read-all", requireCsrf, async (req, res) => {
  await prisma.inAppNotification.updateMany({ where: { recipientId: currentUser(req).id, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

employeeRouter.post("/notifications/:id/read", requireCsrf, async (req, res) => {
  const row = await prisma.inAppNotification.findFirst({ where: { id: param(req, "id"), recipientId: currentUser(req).id } });
  if (!row) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  res.json(await prisma.inAppNotification.update({ where: { id: row.id }, data: { readAt: row.readAt || new Date() } }));
});

employeeRouter.post("/tasks/:id/attachments", requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), assignedEmployeeId: employee.id } });
    if (!task || !req.file) throw new Error("No file selected.");
    const category = classifyUpload(req.file.originalname, req.file.size);
    const attachment = await prisma.attachment.create({
      data: {
        organizationId: employee.organizationId,
        orderId: task.orderId,
        taskId: task.id,
        purpose: String(req.body.purpose || "production"),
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
