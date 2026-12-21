import { prisma } from "../db.js";
import type { Prisma } from "@prisma/client";

type CounterClient = Prisma.TransactionClient | typeof prisma;

async function publicIdTaken(client: CounterClient, prefix: string, publicId: string) {
  switch (prefix) {
    case "LED":
      return Boolean(await client.lead.findUnique({ where: { publicId } }));
    case "APP":
      return Boolean(await client.subscriptionApplication.findUnique({ where: { publicId } }));
    case "CLT":
      return Boolean(await client.clientProfile.findUnique({ where: { publicId } }));
    case "EMP":
      return Boolean(await client.employeeProfile.findUnique({ where: { publicId } }));
    case "DEP":
      return Boolean(await client.department.findUnique({ where: { publicId } }));
    case "ROLE":
      return Boolean(await client.jobRole.findUnique({ where: { publicId } }));
    case "SUB":
      return Boolean(await client.subscription.findUnique({ where: { publicId } }));
    case "ORD":
      return Boolean(await client.order.findUnique({ where: { publicId } }));
    case "TSK":
      return Boolean(await client.task.findUnique({ where: { publicId } }));
    case "PAY":
      return Boolean(await client.paymentRecord.findUnique({ where: { publicId } }));
    case "CON":
      return Boolean(await client.contract.findUnique({ where: { publicId } }));
    case "DEL":
      return Boolean(await client.deliverable.findUnique({ where: { publicId } }));
    default:
      return false;
  }
}

export async function nextPublicId(prefix: string, client: CounterClient = prisma): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const counter = await client.sequenceCounter.upsert({
      where: { name: prefix },
      update: { value: { increment: 1 } },
      create: { name: prefix, value: 1 },
    });
    const publicId = `${prefix}-${String(counter.value).padStart(4, "0")}`;
    if (!(await publicIdTaken(client, prefix, publicId))) return publicId;
  }
  throw new Error("Unable to allocate a public ID.");
}

export const BUSINESS_SEQUENCE_PREFIXES = ["LED", "APP", "CLT", "EMP", "DEP", "ROLE", "SUB", "ORD", "TSK", "PAY", "CON", "DEL"] as const;
