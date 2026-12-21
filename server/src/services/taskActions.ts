import { prisma } from "../db.js";
import { nextPublicId } from "./ids.js";
import { logActivity } from "./activity.js";
import { notifyOrgAdmins, notifyUser } from "./notify.js";
import { taskEmail, deliverableEmail } from "../email/templates.js";
import { requireAssignableEmployee } from "./assignableEmployees.js";
import { canAdminTransition, canEmployeeTransition, normalizeTaskStatus } from "./taskWorkflow.js";

async function recordStatus(taskId: string, fromStatus: string, toStatus: string, actorId: string, note = "") {
  await prisma.taskStatusHistory.create({ data: { taskId, fromStatus, toStatus, note, actorId } });
}

export async function assignTask(input: {
  taskId: string;
  organizationId: string;
  employeeId: string;
  actorId: string;
  priority?: string;
  deadline?: string;
  instructions?: string;
}) {
  const task = await prisma.task.findFirst({ where: { id: input.taskId, organizationId: input.organizationId } });
  if (!task) throw new Error("Task not found.");
  const employee = await requireAssignableEmployee(input.organizationId, input.employeeId);
  const nextStatus = ["submitted", "assigned", "rejected"].includes(task.status) || !task.assignedEmployeeId ? "assigned" : task.status;
  if (task.assignedEmployeeId !== employee.id) {
    await prisma.taskAssignmentHistory.create({
      data: { taskId: task.id, fromEmployeeId: task.assignedEmployeeId, toEmployeeId: employee.id, actorId: input.actorId },
    });
  }
  if (nextStatus !== task.status) await recordStatus(task.id, task.status, nextStatus, input.actorId, "Assigned");
  const updated = await prisma.task.update({
    where: { id: task.id },
    data: {
      assignedEmployeeId: employee.id,
      status: nextStatus,
      priority: input.priority || task.priority,
      expectedDeliveryDate: input.deadline ? new Date(input.deadline) : task.expectedDeliveryDate,
      internalNotes: input.instructions !== undefined ? input.instructions : task.internalNotes,
    },
  });
  const assignedUser = await prisma.user.findUnique({ where: { id: employee.userId } });
  await notifyUser({
    organizationId: input.organizationId,
    recipientId: employee.userId,
    workspace: "employee",
    title: `Task assigned ${task.publicId}`,
    message: `${task.title} was assigned to you.`,
    relatedPublicId: task.publicId,
    actionUrl: `/employee/tasks/${task.publicId}`,
    email: assignedUser?.email,
    emailSubject: `Task assigned ${task.publicId}`,
    recipientName: assignedUser?.firstName,
    renderedEmail: taskEmail({
      kind: "assigned",
      recipientName: assignedUser?.firstName || employee.publicId,
      taskId: task.publicId,
      title: task.title,
      priority: updated.priority,
      deadline: updated.expectedDeliveryDate,
      status: updated.status,
      nextAction: "Open the task and start production.",
      workspace: "employee",
    }),
  });
  await logActivity({ organizationId: input.organizationId, actorId: input.actorId, event: "task_assigned", message: `${task.publicId} -> ${employee.publicId}` });
  return updated;
}

export async function employeeTransition(input: {
  taskId: string;
  employeeId: string;
  actorId: string;
  toStatus: string;
  manage?: boolean;
  organizationId: string;
}) {
  const task = await prisma.task.findFirst({
    where: {
      id: input.taskId,
      organizationId: input.organizationId,
      ...(input.manage ? {} : { assignedEmployeeId: input.employeeId }),
    },
  });
  if (!task) throw new Error("Task not found.");
  if (!canEmployeeTransition(task.status, input.toStatus) && !(input.manage && canAdminTransition(task.status, input.toStatus))) {
    throw new Error("This status change is not allowed.");
  }
  await recordStatus(task.id, task.status, input.toStatus, input.actorId);
  return prisma.task.update({ where: { id: task.id }, data: { status: input.toStatus } });
}

export async function submitQuality(input: {
  taskId: string;
  employeeId: string;
  actorId: string;
  organizationId: string;
  description: string;
  notes?: string;
  links?: string;
}) {
  const task = await prisma.task.findFirst({ where: { id: input.taskId, assignedEmployeeId: input.employeeId, organizationId: input.organizationId } });
  if (!task) throw new Error("Task not found.");
  if (!input.description.trim()) throw new Error("Completed work description is required.");
  if (!["in_production", "rejected"].includes(task.status)) throw new Error("Submit work from In Production.");
  const prefix = `[${task.publicId}]`;
  const version = (await prisma.deliverable.count({ where: { orderId: task.orderId, title: { startsWith: prefix } } })) + 1;
  const deliverable = await prisma.deliverable.create({
    data: {
      publicId: await nextPublicId("DEL"),
      orderId: task.orderId,
      title: `${prefix} Version ${version}`,
      version,
      releaseStatus: "submitted",
      storedPath: "",
      originalFilename: "",
      clientVisible: false,
      uploadedById: input.actorId,
    },
  });
  if (task.status !== "quality_check") await recordStatus(task.id, task.status, "quality_check", input.actorId, input.description);
  const updated = await prisma.task.update({
    where: { id: task.id },
    data: {
      status: "quality_check",
      specialInstructions: input.links ? `${task.specialInstructions}\n${input.links}`.trim() : task.specialInstructions,
    },
  });
  await prisma.taskComment.create({
    data: { taskId: task.id, authorId: input.actorId, body: `Quality submission v${version}: ${input.description}${input.notes ? `\n${input.notes}` : ""}`, internal: true },
  });
  await notifyOrgAdmins(input.organizationId, `Quality check ${task.publicId}`, `${task.title} is ready for Admin review.`, {
    relatedPublicId: task.publicId,
    actionUrl: `/admin/tasks/${task.publicId}`,
    renderedEmail: taskEmail({
      kind: "quality",
      recipientName: "Admin",
      taskId: task.publicId,
      title: task.title,
      status: "quality_check",
      nextAction: "Review the submitted work.",
      workspace: "admin",
    }),
  });
  await logActivity({ organizationId: input.organizationId, actorId: input.actorId, event: "task_quality_submitted", message: `${task.publicId} v${version}` });
  return { task: updated, deliverable };
}

export async function approveAndSubmitToClient(input: { taskId: string; organizationId: string; actorId: string; note?: string }) {
  const task = await prisma.task.findFirst({
    where: { id: input.taskId, organizationId: input.organizationId },
    include: { client: true },
  });
  if (!task) throw new Error("Task not found.");
  if (!["quality_check", "review"].includes(task.status)) throw new Error("This task is not waiting for quality review.");
  const prefix = `[${task.publicId}]`;
  const latest = await prisma.deliverable.findFirst({ where: { orderId: task.orderId, title: { startsWith: prefix } }, orderBy: { version: "desc" } });
  if (latest) {
    await prisma.deliverable.update({ where: { id: latest.id }, data: { clientVisible: true, releaseStatus: "released" } });
    await prisma.attachment.updateMany({
      where: { taskId: task.id, purpose: { startsWith: "deliverable" }, deletedAt: null },
      data: { clientVisible: false },
    });
    await prisma.attachment.updateMany({
      where: { taskId: task.id, purpose: `deliverable_v${latest.version}`, deletedAt: null },
      data: { clientVisible: true },
    });
  }
  await recordStatus(task.id, task.status, "submitted_to_client", input.actorId, input.note || "Approved and submitted to client");
  const updated = await prisma.task.update({ where: { id: task.id }, data: { status: "submitted_to_client" } });
  const clientUser = await prisma.user.findUnique({ where: { id: task.client.userId } });
  await notifyUser({
    organizationId: input.organizationId,
    recipientId: task.client.userId,
    workspace: "client",
    title: `Work ready for review ${task.publicId}`,
    message: `${task.title} is ready for your approval.`,
    relatedPublicId: task.publicId,
    actionUrl: `/client/tasks/${task.publicId}`,
    email: clientUser?.email,
    emailSubject: `Work ready for review ${task.publicId}`,
    recipientName: clientUser?.firstName,
    renderedEmail: deliverableEmail({
      kind: "approval_requested",
      recipientName: clientUser?.firstName || task.client.companyName,
      taskId: task.publicId,
      title: task.title,
      workspace: "client",
    }),
  });
  await logActivity({ organizationId: input.organizationId, actorId: input.actorId, event: "task_submitted_to_client", message: task.publicId });
  return updated;
}

export async function rejectQuality(input: {
  taskId: string;
  organizationId: string;
  actorId: string;
  reason: string;
  notes: string;
  deadline?: string;
}) {
  if (!input.notes.trim()) throw new Error("Correction notes are required.");
  const task = await prisma.task.findFirst({
    where: { id: input.taskId, organizationId: input.organizationId },
    include: { assignedEmployee: true },
  });
  if (!task) throw new Error("Task not found.");
  if (!["quality_check", "review"].includes(task.status)) throw new Error("This task is not waiting for quality review.");
  const prefix = `[${task.publicId}]`;
  const latest = await prisma.deliverable.findFirst({ where: { orderId: task.orderId, title: { startsWith: prefix } }, orderBy: { version: "desc" } });
  if (latest) await prisma.deliverable.update({ where: { id: latest.id }, data: { releaseStatus: "rejected", clientVisible: false } });
  await prisma.attachment.updateMany({
    where: { taskId: task.id, purpose: { startsWith: "deliverable" }, deletedAt: null },
    data: { clientVisible: false },
  });
  await recordStatus(task.id, task.status, "rejected", input.actorId, `${input.reason}: ${input.notes}`);
  const updated = await prisma.task.update({
    where: { id: task.id },
    data: {
      status: "rejected",
      expectedDeliveryDate: input.deadline ? new Date(input.deadline) : task.expectedDeliveryDate,
    },
  });
  await prisma.taskComment.create({
    data: { taskId: task.id, authorId: input.actorId, body: `Correction required: ${input.reason}\n${input.notes}`, internal: true },
  });
  if (task.assignedEmployee) {
    const employeeUser = await prisma.user.findUnique({ where: { id: task.assignedEmployee.userId } });
    await notifyUser({
      organizationId: input.organizationId,
      recipientId: task.assignedEmployee.userId,
      workspace: "employee",
      title: `Corrections required ${task.publicId}`,
      message: input.notes,
      relatedPublicId: task.publicId,
      actionUrl: `/employee/tasks/${task.publicId}`,
      email: employeeUser?.email,
      emailSubject: `Corrections required ${task.publicId}`,
      recipientName: employeeUser?.firstName,
      renderedEmail: taskEmail({
        kind: "corrections",
        recipientName: employeeUser?.firstName || task.assignedEmployee.publicId,
        taskId: task.publicId,
        title: task.title,
        status: "rejected",
        nextAction: "Review the correction notes and resubmit the work.",
        workspace: "employee",
      }),
    });
  }
  await logActivity({ organizationId: input.organizationId, actorId: input.actorId, event: "task_rejected", message: task.publicId });
  return updated;
}

export function isQualityQueue(status: string) {
  return ["quality_check", "review"].includes(normalizeTaskStatus(status) === "quality_check" ? "quality_check" : status) || status === "review";
}
