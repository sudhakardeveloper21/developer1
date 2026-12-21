import { prisma } from "../db.js";
import { publicUserSelect } from "../auth/publicUser.js";
import { sendMail } from "./mail.js";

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
}) {
  if (input.dedupeKey) {
    const existing = await prisma.inAppNotification.findFirst({
      where: { recipientId: input.recipientId, dedupeKey: input.dedupeKey },
    });
    if (existing) return existing;
  }
  let emailStatus = "skipped";
  let emailError = "";
  if (input.email && input.emailSubject) {
    const mail = await sendMail(input.email, input.emailSubject, input.message);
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
    });
  }
}
