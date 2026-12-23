import crypto from "node:crypto";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { hashPassword } from "../auth/passwords.js";
import { assertStrongPassword } from "../security/passwordPolicy.js";
import { logSecurityEvent } from "../security/audit.js";
import { hashToken } from "./subscriptions.js";
import { passwordChangedEmail, passwordResetLinkEmail } from "../email/templates.js";
import { sendRenderedMail } from "./mail.js";
import { logActivity } from "./activity.js";
import type { User } from "@prisma/client";

export const PASSWORD_CHANGE_PURPOSE = "password_change";
export const PASSWORD_CHANGE_TTL_MS = 20 * 60 * 1000;

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 1)}***@${domain}`;
}

export async function revokeUserSessions(userId: string) {
  const rows = await prisma.session.findMany();
  for (const row of rows) {
    try {
      const data = JSON.parse(row.data) as { userId?: string };
      if (data.userId === userId) await prisma.session.delete({ where: { sid: row.sid } });
    } catch {
      // Ignore malformed session rows.
    }
  }
}

export async function requestPasswordChange(user: User) {
  await prisma.accountInvitation.updateMany({
    where: { userId: user.id, purpose: PASSWORD_CHANGE_PURPOSE, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  const token = crypto.randomBytes(32).toString("hex");
  await prisma.accountInvitation.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      purpose: PASSWORD_CHANGE_PURPOSE,
      expiresAt: new Date(Date.now() + PASSWORD_CHANGE_TTL_MS),
    },
  });
  const link = `${env.appUrl}/password-change/${token}`;
  const mail = await sendRenderedMail(user.email, passwordResetLinkEmail({
    firstName: user.firstName,
    resetUrl: link,
    expiresIn: "20 minutes",
  }));
  await logActivity({ actorId: user.id, event: "password_change_requested", message: "Password change link requested" });
  return { mailStatus: mail.status, maskedEmail: maskEmail(user.email) };
}

export async function inspectPasswordChangeToken(token: string) {
  const invitation = await prisma.accountInvitation.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!invitation || invitation.purpose !== PASSWORD_CHANGE_PURPOSE) return { status: "invalid" as const };
  if (invitation.consumedAt) return { status: "used" as const };
  if (invitation.expiresAt < new Date()) return { status: "expired" as const };
  return { status: "valid" as const, userId: invitation.userId, invitationId: invitation.id };
}

export async function completePasswordChange(token: string, password: string) {
  const inspection = await inspectPasswordChangeToken(token);
  if (inspection.status !== "valid") {
    const error = inspection.status === "expired" ? "This password-change link has expired." : inspection.status === "used" ? "This password-change link has already been used." : "This password-change link is invalid.";
    throw new Error(error);
  }
  const user = await prisma.user.findUnique({ where: { id: inspection.userId } });
  if (!user) throw new Error("This password-change link is invalid.");
  assertStrongPassword(password);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  await prisma.accountInvitation.update({ where: { id: inspection.invitationId }, data: { consumedAt: new Date() } });
  await prisma.accountInvitation.updateMany({
    where: { userId: user.id, purpose: PASSWORD_CHANGE_PURPOSE, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  await prisma.passwordResetGrant.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
  await revokeUserSessions(user.id);
  await logActivity({ actorId: user.id, event: "password_changed", message: "Password changed with email link" });
  await logSecurityEvent({ actorId: user.id, subjectId: user.id, event: "auth.password_changed" });
  await sendRenderedMail(user.email, passwordChangedEmail({ firstName: user.firstName, changedAt: new Date() }));
  return { ok: true };
}
