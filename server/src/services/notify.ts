import { prisma } from "../db.js";
import { publicUserSelect } from "../auth/publicUser.js";
import { genericNotificationEmail } from "../email/templates.js";
import type { RenderedEmail } from "../email/layout.js";
import { sendRenderedMail } from "./mail.js";

export async function notifyUser(input: {
  organizationId: string;
  recipientId: string;
  workspace: string;
  title: string;
  message: string;
  actionUrl?: string;
  relatedPublicId?: string;
  dedupeKey?: string;
  email?: string;
  emailSubject?: string;
  renderedEmail?: RenderedEmail;
  recipientName?: string;
}) {
  const recipient = await prisma.user.findUnique({ where: { id: input.recipientId }, select: { deletedAt: true } });
  if (!recipient || recipient.deletedAt) return null;
  if (input.dedupeKey) {
    const existing = await prisma.inAppNotification.findFirst({
      where: { recipientId: input.recipientId, dedupeKey: input.dedupeKey },
    });
    if (existing) return existing;
  }
  let emailStatus = "skipped";
  let emailError = "";
  if (input.email && (input.renderedEmail || input.emailSubject)) {
    const rendered = input.renderedEmail || genericNotificationEmail({
      recipientName: input.recipientName,
      title: input.emailSubject || input.title,
      message: input.message,
      actionUrl: input.actionUrl,
    });
    const mail = await sendRenderedMail(input.email, rendered);
    emailStatus = mail.status;
    emailError = mail.error.slice(0, 191);
  }
  return prisma.inAppNotification.create({
    data: {
      organizationId: input.organizationId,
      recipientId: input.recipientId,
      workspace: input.workspace,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl || "",
      relatedPublicId: input.relatedPublicId || "",
      dedupeKey: input.dedupeKey || "",
      emailStatus,
      emailError,
      emailSentAt: emailStatus === "sent" ? new Date() : null,
    },
  });
}

export async function notifyOrgAdmins(organizationId: string, title: string, message: string, extra: {
  actionUrl?: string;
  relatedPublicId?: string;
  dedupeKey?: string;
  renderedEmail?: RenderedEmail;
} = {}) {
  const admins = await prisma.administratorProfile.findMany({
    where: { organizationId },
    include: { user: { select: publicUserSelect } },
  });
  for (const admin of admins) {
    await notifyUser({
      organizationId,
      recipientId: admin.userId,
      workspace: "admin",
      title,
      message,
      actionUrl: extra.actionUrl,
      relatedPublicId: extra.relatedPublicId,
      dedupeKey: extra.dedupeKey ? `${extra.dedupeKey}-${admin.userId}` : "",
      email: admin.user.email,
      emailSubject: title,
      renderedEmail: extra.renderedEmail,
      recipientName: admin.user.firstName,
    });
  }
}
