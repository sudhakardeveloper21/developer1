import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";

export async function logActivity(input: {
  organizationId?: string | null;
  actorId?: string | null;
  event: string;
  message?: string;
  metadata?: Record<string, unknown>;
}) {
  if (input.actorId) {
    const actor = await prisma.user.findUnique({ where: { id: input.actorId }, select: { protectedAccount: true } });
    if (actor?.protectedAccount) return;
  }
  await prisma.activityLog.create({
    data: {
      organizationId: input.organizationId || null,
      actorId: input.actorId || null,
      event: input.event,
      message: input.message || "",
      metadata: (input.metadata || {}) as Prisma.InputJsonValue,
    },
  });
}
