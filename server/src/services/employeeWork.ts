import { prisma } from "../db.js";
import { nextPublicId } from "./ids.js";

const CLOSED_ORDER_STAGES = ["completed", "cancelled"];
const CLOSED_TASK_STATUSES = ["completed", "cancelled"];

export async function ensureProducerOrderTasks(input: {
  organizationId: string;
  employeeId: string;
  actorId: string;
}) {
  const orders = await prisma.order.findMany({
    where: {
      organizationId: input.organizationId,
      assignedProducerId: input.employeeId,
      workflowStage: { notIn: CLOSED_ORDER_STAGES },
      orderStatus: { not: "completed" },
    },
    select: { id: true },
  });

  for (const order of orders) {
    await prisma.$transaction(async (tx) => {
      const current = await tx.order.findFirst({
        where: { id: order.id, assignedProducerId: input.employeeId },
        include: { tasks: true },
      });
      if (!current) return;

      const mine = current.tasks.filter((task) => task.assignedEmployeeId === input.employeeId);
      const unassigned = current.tasks.filter((task) => !task.assignedEmployeeId && !CLOSED_TASK_STATUSES.includes(task.status));
      for (const task of unassigned) {
        const nextStatus = ["submitted", "assigned"].includes(task.status) ? "assigned" : task.status;
        await tx.task.update({
          where: { id: task.id },
          data: { assignedEmployeeId: input.employeeId, status: nextStatus },
        });
        await tx.taskAssignmentHistory.create({
          data: { taskId: task.id, fromEmployeeId: task.assignedEmployeeId, toEmployeeId: input.employeeId, actorId: input.actorId },
        });
        if (nextStatus !== task.status) {
          await tx.taskStatusHistory.create({
            data: { taskId: task.id, fromStatus: task.status, toStatus: nextStatus, note: "Assigned with order", actorId: input.actorId },
          });
        }
      }
      if (mine.length || unassigned.length || current.tasks.length) return;

      const task = await tx.task.create({
        data: {
          publicId: await nextPublicId("TSK", tx),
          organizationId: current.organizationId,
          orderId: current.id,
          clientId: current.clientId,
          serviceId: current.serviceId,
          title: current.title || current.packageSnapshotName || current.publicId,
          description: current.requirements || "",
          targetAudience: "",
          contentObjective: "",
          referenceLinks: current.referenceLinks || "",
          brandGuidelines: "",
          specialInstructions: "",
          internalNotes: "",
          assignedEmployeeId: input.employeeId,
          status: "assigned",
          priority: current.priority || "medium",
          expectedDeliveryDate: current.expectedDeliveryDate,
          createdById: input.actorId,
        },
      });
      await tx.taskStatusHistory.create({
        data: { taskId: task.id, toStatus: "assigned", note: "Created from assigned order", actorId: input.actorId },
      });
      await tx.taskAssignmentHistory.create({
        data: { taskId: task.id, toEmployeeId: input.employeeId, actorId: input.actorId },
      });
    });
  }
}
