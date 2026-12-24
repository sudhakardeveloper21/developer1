import type { Prisma } from "@prisma/client";
import { nextPublicId } from "./ids.js";
import { clientRevisionLimit } from "./revisions.js";

type Tx = Prisma.TransactionClient;

type TemplateLike = {
  id?: string | null;
  name: string;
  description: string;
  quantity: number;
  deliverableRequirements: string;
  turnaroundDays: number;
};

export async function generateOrdersForSubscription(
  tx: Tx,
  input: {
    subscription: {
      id: string;
      organizationId: string;
      clientId: string;
      packageId: string;
      agreedPrice: Prisma.Decimal | number;
      packageSnapshotName: string;
      isDemo: boolean;
    };
    pkg: {
      id: string;
      serviceId: string;
      name: string;
      description: string;
      revisionsIncluded: number;
      turnaroundDays: number;
      aiCreditBudget: number;
      deliverables: Array<{ text: string }>;
      orderTemplates: Array<{
        id: string;
        name: string;
        description: string;
        quantity: number;
        deliverableRequirements: string;
        turnaroundDays: number;
        isActive: boolean;
      }>;
    };
    actorId: string;
  },
) {
  const active = input.pkg.orderTemplates.filter((row) => row.isActive);
  const templates: TemplateLike[] = active.length
    ? active
    : [{
        id: null,
        name: input.pkg.name,
        description: input.pkg.description,
        quantity: 1,
        deliverableRequirements: input.pkg.deliverables.map((line) => line.text).join("\n"),
        turnaroundDays: input.pkg.turnaroundDays,
      }];

  const created = [];
  for (const template of templates) {
    const deliverables = template.deliverableRequirements
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const order = await tx.order.create({
      data: {
        publicId: await nextPublicId("ORD", tx),
        title: template.name,
        organizationId: input.subscription.organizationId,
        clientId: input.subscription.clientId,
        serviceId: input.pkg.serviceId,
        packageId: input.pkg.id,
        subscriptionId: input.subscription.id,
        packageOrderTemplateId: template.id || null,
        packageSnapshotName: input.subscription.packageSnapshotName || input.pkg.name,
        packageSnapshotPrice: input.subscription.agreedPrice,
        quantity: template.quantity || 1,
        workflowStage: "submitted",
        lifecycleStage: "approved_for_work",
        requirements: "",
        referenceLinks: "",
        subtotal: 0,
        gstAmount: 0,
        total: 0,
        revisionsAllowed: clientRevisionLimit(input.pkg.revisionsIncluded),
        turnaroundSnapshot: template.turnaroundDays || input.pkg.turnaroundDays,
        creditBudgetSnapshot: input.pkg.aiCreditBudget,
        deliverablesSnapshot: deliverables.length ? deliverables : input.pkg.deliverables.map((line) => line.text),
        createdById: input.actorId,
        isDemo: input.subscription.isDemo,
        orderStatus: "pending",
      },
    });
    created.push(order);
  }
  return created;
}
