import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";

const REDACT = /password|otp|token|secret|cookie|authorization|recovery/i;

function clientIp(req?: Request) {
  if (!req) return "";
  return String(req.ip || req.socket.remoteAddress || "");
}

function safeMetadata(metadata?: Record<string, unknown>) {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata || {})) {
    output[key] = REDACT.test(key) ? "[redacted]" : value;
  }
  return output;
}

export async function logSecurityEvent(input: {
  req?: Request;
  actorId?: string | null;
  subjectId?: string | null;
  event: string;
  outcome?: "success" | "failure" | "blocked";
  metadata?: Record<string, unknown>;
}) {
  await prisma.securityAuditLog.create({
    data: {
      actorId: input.actorId || null,
      subjectId: input.subjectId || null,
      event: input.event,
      outcome: input.outcome || "success",
      ipAddress: clientIp(input.req).slice(0, 191),
      userAgent: String(input.req?.get("user-agent") || "").slice(0, 191),
      requestId: String(input.req?.get("x-request-id") || (input.req as Request & { requestId?: string })?.requestId || "").slice(0, 191),
      metadata: safeMetadata(input.metadata) as Prisma.InputJsonValue,
    },
  });
}
