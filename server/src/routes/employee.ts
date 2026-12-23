import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireCsrf, requireRole } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { classifyUpload, upload } from "../services/files.js";
import { permittedOrderStages } from "../services/workflow.js";
import { nextPublicId } from "../services/ids.js";
import { hasPermission, type Role } from "../auth/permissions.js";
import { notifyUser } from "../services/notify.js";
import { orderEmail } from "../email/templates.js";
import { employeeAnalytics } from "../services/analytics.js";
import { assignTask, approveAndSubmitToClient, employeeTransition, rejectQuality, submitQuality } from "../services/taskActions.js";
import { listAssignableEmployees } from "../services/assignableEmployees.js";
import { saveTaskUploads, uploadedFiles } from "../services/taskFiles.js";
import { publicUserSelect } from "../auth/publicUser.js";
import { ensureProducerOrderTasks } from "../services/employeeWork.js";
export const employeeRouter = Router();
employeeRouter.use(requireAuth);
employeeRouter.use(requireRole("STUDIO_MANAGER", "SALES_EXECUTIVE", "ACCOUNT_MANAGER", "PRODUCER", "QUALITY_ANALYST"));
employeeRouter.use(["/payments", "/clients", "/packages", "/employees", "/leads", "/subscription-requests", "/departments", "/job-roles", "/services", "/contracts", "/reports"], (_req, res) => {
  res.status(403).json({ error: "You do not have permission for this action." });
});

function employeeOf(req: Parameters<typeof currentUser>[0]) {
  const user = currentUser(req);
  if (!user.employeeProfile) throw new Error("Employee access only.");
  return { user, employee: user.employeeProfile };
}

function assignedOrderWhere(employeeId: string) {
  return {
    OR: [
      { assignedProducerId: employeeId },
      { tasks: { some: { assignedEmployeeId: employeeId } } },
    ],
  };
}

function taskScope(_user: ReturnType<typeof currentUser>, employeeId: string, organizationId: string) {
  return { organizationId, assignedEmployeeId: employeeId };
}

function orderScope(_user: ReturnType<typeof currentUser>, employeeId: string, organizationId: string) {
  return { organizationId, ...assignedOrderWhere(employeeId) };
}

async function prepareEmployeeWork(user: ReturnType<typeof currentUser>, employee: { id: string; organizationId: string }) {
  await ensureProducerOrderTasks({
    organizationId: employee.organizationId,
    employeeId: employee.id,
    actorId: user.id,
  });
}

employeeRouter.get("/analytics", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    res.json(await employeeAnalytics({
      organizationId: employee.organizationId,
      employeeId: employee.id,
      role: user.role,
      query: req.query as Record<string, string>,
    }));
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/dashboard", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    await prepareEmployeeWork(user, employee);
    const tasks = await prisma.task.findMany({ where: taskScope(user, employee.id, employee.organizationId), include: { client: { select: { publicId: true, companyName: true, accountStatus: true } }, order: true }, orderBy: { createdAt: "desc" } });
    res.json({
      tasks,
      open: tasks.filter((task) => !["completed", "cancelled"].includes(task.status)).length,
      review: tasks.filter((task) => ["review", "quality_check"].includes(task.status)).length,
    });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/tasks", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    await prepareEmployeeWork(user, employee);
    res.json({ rows: await prisma.task.findMany({ where: taskScope(user, employee.id, employee.organizationId), include: { client: { select: { publicId: true, companyName: true, accountStatus: true } }, order: true }, orderBy: { createdAt: "desc" } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/tasks/:id", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    await prepareEmployeeWork(user, employee);
    const row = await prisma.task.findFirst({
      where: {
        publicId: param(req, "id"),
        organizationId: employee.organizationId,
        assignedEmployeeId: employee.id,
      },
      include: { client: { select: { publicId: true, companyName: true, accountStatus: true } }, order: true, comments: { include: { author: { select: { id: true, firstName: true, lastName: true, role: true } } } }, attachments: { where: { deletedAt: null } }, statusHistory: { orderBy: { createdAt: "asc" } }, assignmentHistory: true },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const deliverables = await prisma.deliverable.findMany({ where: { orderId: row.orderId, title: { startsWith: `[${row.publicId}]` } }, orderBy: { version: "asc" } });
    res.json({ row: { ...row, deliverables } });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/assignable-employees", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    if (!hasPermission(user.role as Role, "task.manage")) {
      res.status(403).json({ error: "You do not have permission for this action." });
      return;
    }
    res.json({ rows: await listAssignableEmployees(employee.organizationId) });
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
        organizationId: employee.organizationId,
        assignedEmployeeId: employee.id,
      },
    });
    if (!task) throw new Error("Not found.");
    const body = z.object({ status: z.string().optional(), description: z.string().optional() }).parse(req.body);
    if (body.status && body.status !== task.status) {
      res.json(await employeeTransition({
        taskId: task.id,
        employeeId: employee.id,
        actorId: user.id,
        toStatus: body.status,
        manage: hasPermission(user.role as Role, "task.manage"),
        organizationId: employee.organizationId,
      }));
      return;
    }
    res.json(task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Update failed." });
  }
});

employeeRouter.post("/tasks/:id/assign", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    if (!hasPermission(user.role as Role, "task.manage")) throw new Error("You do not have permission for this action.");
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: employee.organizationId } });
    if (!task) throw new Error("Task not found.");
    const body = z.object({ assignedEmployeeId: z.string().min(1), priority: z.string().optional(), deadline: z.string().optional(), instructions: z.string().optional() }).parse(req.body);
    res.json(await assignTask({
      taskId: task.id,
      organizationId: employee.organizationId,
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

employeeRouter.post("/tasks/:id/quality-submit", requireCsrf, upload.array("files", 10), async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), assignedEmployeeId: employee.id } });
    if (!task) throw new Error("Task not found.");
    if (!uploadedFiles(req).length) throw new Error("Upload at least one completed work file.");
    const result = await submitQuality({
      taskId: task.id,
      employeeId: employee.id,
      actorId: user.id,
      organizationId: employee.organizationId,
      description: String(req.body.description || ""),
      notes: String(req.body.notes || ""),
      links: String(req.body.links || ""),
    });
    await saveTaskUploads({
      files: uploadedFiles(req),
      organizationId: employee.organizationId,
      orderId: task.orderId,
      taskId: task.id,
      uploadedById: user.id,
      purpose: `deliverable_v${result.deliverable.version}`,
      clientVisible: false,
    });
    res.json(result.task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Submission failed." });
  }
});

employeeRouter.post("/tasks/:id/quality/approve", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    if (!hasPermission(user.role as Role, "task.manage")) throw new Error("You do not have permission for this action.");
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: employee.organizationId } });
    if (!task) throw new Error("Task not found.");
    res.json(await approveAndSubmitToClient({ taskId: task.id, organizationId: employee.organizationId, actorId: user.id }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Approval failed." });
  }
});

employeeRouter.post("/tasks/:id/quality/reject", requireCsrf, upload.array("files", 8), async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    if (!hasPermission(user.role as Role, "task.manage")) throw new Error("You do not have permission for this action.");
    const task = await prisma.task.findFirst({ where: { publicId: param(req, "id"), organizationId: employee.organizationId } });
    if (!task) throw new Error("Task not found.");
    const updated = await rejectQuality({
      taskId: task.id,
      organizationId: employee.organizationId,
      actorId: user.id,
      reason: String(req.body.reason || "Corrections required"),
      notes: String(req.body.notes || ""),
      deadline: String(req.body.deadline || ""),
    });
    await saveTaskUploads({
      files: uploadedFiles(req),
      organizationId: employee.organizationId,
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

employeeRouter.post("/tasks/:id/comments", requireCsrf, async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    const task = await prisma.task.findFirst({
      where: {
        publicId: param(req, "id"),
        organizationId: employee.organizationId,
        assignedEmployeeId: employee.id,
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
    await prepareEmployeeWork(user, employee);
    const row = await prisma.order.findFirst({
      where: {
        publicId: param(req, "id"),
        ...orderScope(user, employee.id, employee.organizationId),
      },
      include: { client: { select: { publicId: true, companyName: true, accountStatus: true } }, tasks: true, deliverables: true, timeLogs: { where: { employeeId: employee.id } }, creditLogs: { where: { employeeId: employee.id } }, statusHistory: true, attachments: { where: { deletedAt: null } } },
    });
    if (!row) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({ row: { ...row, tasks: row.tasks.filter((task) => task.assignedEmployeeId === employee.id) }, nextStages: permittedOrderStages(currentUser(req).role, row.workflowStage) });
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
        include: { client: { select: { publicId: true, companyName: true, accountStatus: true } }, package: true },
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
    const client = await prisma.clientProfile.findUnique({ where: { id: order.clientId }, include: { user: { select: publicUserSelect } } });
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
        recipientName: client.user.firstName,
        renderedEmail: orderEmail({
          kind: toStage === "completed" ? "completed" : "updated",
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
    await prepareEmployeeWork(user, employee);
    res.json({ rows: await prisma.task.findMany({ where: { ...taskScope(user, employee.id, employee.organizationId), status: { in: ["submitted", "in_production", "review"] } }, include: { client: { select: { publicId: true, companyName: true, accountStatus: true } } } }) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : "Forbidden" });
  }
});

employeeRouter.get("/calendar", async (req, res) => {
  try {
    const { user, employee } = employeeOf(req);
    await prepareEmployeeWork(user, employee);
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
        clientVisible: false,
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
