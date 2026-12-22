import crypto from "node:crypto";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { nextPublicId } from "./ids.js";
import { applicationReceivedEmail, clientWelcomeEmail } from "../email/templates.js";
import { sendRenderedMail, fictionalEmail } from "./mail.js";
import { logActivity } from "./activity.js";
import { notifyOrgAdmins } from "./notify.js";
import { resolvePublicRequestOrganization } from "./storefront.js";
import { generateOrdersForSubscription } from "./packageOrders.js";

const OPEN = ["new", "under_review", "contacted", "approved", "activation_sent", "on_hold"];

function money(base: number, rate: number) {
  const price = Number(base.toFixed(2));
  const gst = Number(((price * rate) / 100).toFixed(2));
  return { price, gst };
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function submitRequest(input: {
  name: string;
  email: string;
  phone?: string;
  company: string;
  industry?: string;
  website?: string;
  packageSlug: string;
  message?: string;
  consent: boolean;
  honeypot?: string;
}) {
  if (input.honeypot) throw new Error("Request rejected.");
  if (!input.consent) throw new Error("Consent is required.");
  const email = input.email.trim().toLowerCase();
  const organization = await resolvePublicRequestOrganization(email);
  const pkg = await prisma.package.findFirst({
    where: { slug: input.packageSlug, publicationStatus: "published", archivedAt: null },
    include: { service: true, deliverables: true },
  });
  if (!pkg) throw new Error("Select a published package.");
  const duplicate = await prisma.subscriptionApplication.findFirst({
    where: { email, packageId: pkg.id, organizationId: organization.id, status: { in: OPEN } },
  });
  if (duplicate) throw new Error("A subscription request for this package is already open for this email.");
  const price = Number(pkg.promotionalPrice && Number(pkg.promotionalPrice) > 0 ? pkg.promotionalPrice : pkg.basePrice);
  const { gst } = money(price, Number(pkg.gstRate));
  const lead = await prisma.lead.create({
    data: {
      publicId: await nextPublicId("LED"),
      organizationId: organization.id,
      name: input.name.trim(),
      email,
      phone: input.phone || "",
      company: input.company.trim(),
      source: "content_club_lp",
      notes: `Subscription request for ${pkg.name}`,
    },
  });
  const application = await prisma.subscriptionApplication.create({
    data: {
      publicId: await nextPublicId("APP"),
      organizationId: organization.id,
      leadId: lead.id,
      fullName: input.name.trim(),
      businessName: input.company.trim(),
      email,
      whatsapp: input.phone || "",
      industry: input.industry || "",
      website: input.website || "",
      serviceId: pkg.serviceId,
      packageId: pkg.id,
      priceSnapshot: price,
      gstSnapshot: gst,
      requirements: input.message || "",
      adminNotes: "",
      consentAt: new Date(),
    },
  });
  const mail = await sendRenderedMail(email, applicationReceivedEmail({
    clientName: application.fullName,
    applicationId: application.publicId,
    packageName: pkg.name,
    submittedAt: application.createdAt,
  }));
  await prisma.subscriptionApplication.update({
    where: { id: application.id },
    data: { confirmationEmailStatus: mail.status, confirmationEmailError: mail.error.slice(0, 191) },
  });
  await notifyOrgAdmins(organization.id, "New subscription request", `${application.fullName} requested ${pkg.name}.`, {
    actionUrl: `/admin/subscription-requests/${application.publicId}`,
    relatedPublicId: application.publicId,
    dedupeKey: `app-${application.publicId}`,
    renderedEmail: applicationReceivedEmail({
      clientName: application.fullName,
      applicationId: application.publicId,
      packageName: pkg.name,
      submittedAt: application.createdAt,
    }),
  });
  await logActivity({
    organizationId: organization.id,
    event: "lead_created",
    message: application.publicId,
    metadata: { package: pkg.slug, email },
  });
  return application;
}

export async function approveApplication(applicationId: string, actorId: string, validityDays = 30) {
  return prisma.$transaction(async (tx) => {
    const application = await tx.subscriptionApplication.findUnique({
      where: { publicId: applicationId },
      include: { package: { include: { deliverables: true, orderTemplates: { orderBy: { sortOrder: "asc" } } } } },
    });
    if (!application) throw new Error("Application not found.");
    if (application.status === "activated" || application.status === "rejected") {
      throw new Error("This application cannot be approved.");
    }
    if (application.clientId && application.subscriptionId) {
      return { application, token: "", alreadyApproved: true };
    }
    const existing = await tx.user.findUnique({ where: { email: application.email }, include: { clientProfile: true } });
    if (existing && existing.role !== "CLIENT") {
      throw new Error("This email belongs to an employee or administrator and cannot become a client account.");
    }
    if (existing && !existing.clientProfile) {
      throw new Error("This email already has an account that is not a client.");
    }
    let user = existing;
    let createdUser = false;
    if (!user) {
      const [firstName, ...rest] = application.fullName.split(" ");
      const created = await tx.user.create({
        data: {
          email: application.email,
          firstName,
          lastName: rest.join(" "),
          phone: application.whatsapp,
          role: "CLIENT",
          accountStatus: "PENDING",
          isActive: false,
        },
      });
      user = { ...created, clientProfile: null };
      createdUser = true;
    }
    let client = existing?.clientProfile ?? null;
    if (!client) {
      client = await tx.clientProfile.create({
        data: {
          userId: user.id,
          organizationId: application.organizationId,
          publicId: await nextPublicId("CLT", tx),
          companyName: application.businessName || application.fullName,
          industry: application.industry,
          website: application.website,
          whatsapp: application.whatsapp,
          address: "",
          billingAddress: "",
          notes: "",
        },
      });
    }
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + validityDays);
    const subscription = await tx.subscription.create({
      data: {
        publicId: await nextPublicId("SUB", tx),
        organizationId: application.organizationId,
        clientId: client.id,
        packageId: application.packageId,
        status: user.accountStatus === "ACTIVE" ? "active" : "pending",
        startDate: start,
        periodStart: start,
        periodEnd: end,
        renewalDate: end,
        agreedPrice: application.priceSnapshot,
        gstAmount: application.gstSnapshot,
        billingInterval: application.package.billingInterval || application.package.billingType,
        packageSnapshotName: application.package.name,
        deliverablesSnapshot: application.package.deliverables.map((line) => line.text),
        taskAllowance: application.package.taskAllowance,
        orderAllowance: application.package.orderAllowance,
        paymentStatus: "pending",
        isDemo: fictionalEmail(application.email),
        pricingNote: "Agreed price snapshot. Later package edits do not change this subscription.",
        calendarNotes: "",
      },
    });
    await tx.paymentRecord.create({
      data: {
        publicId: await nextPublicId("PAY", tx),
        organizationId: application.organizationId,
        subscriptionId: subscription.id,
        clientId: client.id,
        baseAmount: application.priceSnapshot,
        gstAmount: application.gstSnapshot,
        amount: Number(application.priceSnapshot) + Number(application.gstSnapshot),
        status: "pending",
        notes: "Manual payment. Account activation does not depend on payment.",
        createdById: actorId,
        isDemo: fictionalEmail(application.email),
      },
    });
    let token = "";
    if (createdUser || user.accountStatus !== "ACTIVE") {
      token = crypto.randomBytes(32).toString("hex");
      await tx.accountInvitation.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          purpose: "client",
          invitedById: actorId,
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        },
      });
    }
    const updated = await tx.subscriptionApplication.update({
      where: { id: application.id },
      data: {
        status: token ? "approved" : "activated",
        clientId: client.id,
        subscriptionId: subscription.id,
        activatedAt: token ? null : new Date(),
      },
    });
    await generateOrdersForSubscription(tx, {
      subscription,
      pkg: application.package,
      actorId,
    });
    return { application: updated, token, alreadyApproved: false, actorId };
  });
}

export async function sendActivationEmail(applicationEmail: string, applicationId: string, token: string) {
  const link = `${env.appUrl}/activate/${token}`;
  if (fictionalEmail(applicationEmail)) {
    await prisma.subscriptionApplication.update({
      where: { publicId: applicationId },
      data: { status: "activation_sent" },
    });
    return { status: "skipped_demo", error: "", link };
  }
  const application = await prisma.subscriptionApplication.findUnique({
    where: { publicId: applicationId },
    include: { package: true, client: true },
  });
  const mail = await sendRenderedMail(applicationEmail, clientWelcomeEmail({
    clientName: application?.fullName || applicationEmail,
    clientId: application?.client?.publicId || applicationId,
    companyName: application?.businessName || application?.client?.companyName,
    packageName: application?.package.name,
    activationUrl: link,
    expiresIn: "72 hours",
  }));
  if (mail.status === "sent") {
    await prisma.subscriptionApplication.update({
      where: { publicId: applicationId },
      data: { status: "activation_sent" },
    });
  }
  return { ...mail, link };
}
