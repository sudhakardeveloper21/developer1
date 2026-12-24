import crypto from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../db.js";
import { hashPassword, needsRehash, verifyPassword } from "../auth/passwords.js";
import { portalForRole } from "../auth/permissions.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { currentUser } from "../types.js";
import { issueOtp, verifyOtp } from "../services/otp.js";
import { hashToken } from "../services/subscriptions.js";
import { logActivity } from "../services/activity.js";
import { passwordChangedEmail, subscriptionActivatedEmail } from "../email/templates.js";
import { sendRenderedMail } from "../services/mail.js";
import { completePasswordChange, inspectPasswordChangeToken, maskEmail, requestPasswordChange, revokeUserSessions } from "../services/passwordChange.js";
import { assertProfileImageBytes, classifyProfileImage, upload } from "../services/files.js";
import { dateOnlyToUtc, formatDateOnly, validateDateOfBirth } from "../services/greeting.js";
import { organizationIdFor } from "../services/org.js";
import { env } from "../config/env.js";
import fs from "node:fs";
import { assertStrongPassword } from "../security/passwordPolicy.js";
import { logSecurityEvent } from "../security/audit.js";
import { assertNotThrottled, clearAuthFailures, recordAuthFailure, throttleKeys } from "../security/throttle.js";
import { consumeRecoveryCode, decryptSecret, encryptSecret, generateRecoveryCodes, generateTotpSecret, hashRecoveryCode, otpauthUrl, verifyTotp } from "../security/mfa.js";

export const authRouter = Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.get("/csrf", (req, res) => {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(24).toString("hex");
  res.json({ csrfToken: req.session.csrfToken });
});

authRouter.get("/me", async (req, res) => {
  try {
    const user = currentUser(req);
    const organizationId = organizationIdFor(user);
    const organization = organizationId ? await prisma.organization.findUnique({ where: { id: organizationId } }) : null;
    res.json({
      id: user.id,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`.trim() || user.email,
      role: user.role,
      portal: portalForRole(user.role),
      company: user.clientProfile?.companyName || "",
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      dateOfBirth: formatDateOnly(user.dateOfBirth),
      profileImage: user.profileImage ? `/api/files/profile/${user.id}?v=${user.updatedAt.getTime()}` : "",
      companyLogo: user.clientProfile?.companyLogo ? `/api/files/logo/${user.clientProfile.id}` : "",
      organization: organization?.name || "",
      accountStatus: user.accountStatus,
      maskedEmail: maskEmail(user.email),
      mfaEnabled: user.mfaEnabled,
      mfaVerified: Boolean(req.session.mfaVerified || !user.mfaEnabled),
      mfaEnrollmentRequired: false,
      protectedAccount: user.protectedAccount,
    });
  } catch {
    res.status(401).json({ error: "Sign in required." });
  }
});

function establishAuthenticatedSession(req: import("express").Request, userId: string, remember = false) {
  return new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }
      req.session.userId = userId;
      req.session.csrfToken = crypto.randomBytes(24).toString("hex");
      req.session.authenticatedAt = Date.now();
      req.session.lastSeenAt = Date.now();
      req.session.mfaVerified = false;
      if (remember) req.session.cookie.maxAge = 1000 * 60 * 60 * 24 * 30;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

function needsMfaChallenge(user: { mfaEnabled: boolean }) {
  return user.mfaEnabled;
}

async function finishLogin(req: import("express").Request, user: { id: string; email: string; role: string; protectedAccount: boolean; mfaEnabled: boolean }, remember = false) {
  await establishAuthenticatedSession(req, user.id, remember);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await logActivity({ actorId: user.id, event: "login", message: user.email });
  await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: "auth.login", metadata: { method: "password" } });
  if (needsMfaChallenge(user)) {
    return {
      portal: user.mfaEnabled ? "/mfa" : "/mfa/setup",
      csrfToken: req.session.csrfToken,
      mfaRequired: user.mfaEnabled,
      mfaEnrollmentRequired: !user.mfaEnabled,
    };
  }
  req.session.mfaVerified = true;
  return { portal: portalForRole(user.role as "SUPER_ADMIN"), csrfToken: req.session.csrfToken };
}

authRouter.post("/login", loginLimit, requireCsrf, async (req, res) => {
  const body = z.object({ email: z.string().email(), password: z.string().min(1), remember: z.boolean().optional() }).parse(req.body);
  const keys = throttleKeys("login", String(req.ip || ""), body.email);
  try {
    await assertNotThrottled(keys);
  } catch (error) {
    await logSecurityEvent({ req, event: "auth.login", outcome: "blocked", metadata: { reason: "throttled" } });
    res.status(429).json({ error: error instanceof Error ? error.message : "Too many attempts. Try again later." });
    return;
  }
  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    await recordAuthFailure(keys);
    await logSecurityEvent({ req, subjectId: user?.id, event: "auth.login", outcome: "failure" });
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  if (user.accountStatus !== "ACTIVE" || !user.isActive || user.deletedAt) {
    await logSecurityEvent({ req, subjectId: user.id, event: "auth.login", outcome: "failure", metadata: { reason: "inactive" } });
    res.status(403).json({ error: "This account is not active." });
    return;
  }
  if (needsRehash(user.passwordHash)) {
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.password) } });
  }
  await clearAuthFailures(keys);
  res.json(await finishLogin(req, user, Boolean(body.remember)));
});

authRouter.post("/logout", requireCsrf, (req, res) => {
  const userId = req.session.userId;
  req.session.destroy(() => {
    if (userId) void logActivity({ actorId: userId, event: "logout", message: "Signed out" });
    res.clearCookie("cc.sid", { path: "/", httpOnly: true, sameSite: "lax", secure: env.cookieSecure });
    res.json({ ok: true });
  });
});

authRouter.post("/otp/request", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    const result = await issueOtp(body.email, "login", req.sessionID);
    req.session.otpChallengeId = result.challengeId || undefined;
    res.json({ message: result.message });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

authRouter.post("/otp/resend", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    const result = await issueOtp(body.email, "login", req.sessionID);
    req.session.otpChallengeId = result.challengeId || undefined;
    res.json({ message: result.message });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

authRouter.post("/otp/verify", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ code: z.string().min(4) }).parse(req.body);
    if (!req.session.otpChallengeId) throw new Error("Invalid or expired verification code.");
    const userId = await verifyOtp(req.session.otpChallengeId, body.code, "login", req.sessionID);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.accountStatus !== "ACTIVE" || user.deletedAt) throw new Error("This account is not active.");
    await clearAuthFailures(throttleKeys("otp", String(req.ip || ""), user.email));
    res.json(await finishLogin(req, user));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Verification failed." });
  }
});

authRouter.post("/password/forgot", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    const result = await issueOtp(body.email, "password_reset", req.sessionID);
    req.session.otpChallengeId = result.challengeId || undefined;
    res.json({ message: result.message });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

authRouter.post("/password/resend", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    const result = await issueOtp(body.email, "password_reset", req.sessionID);
    req.session.otpChallengeId = result.challengeId || undefined;
    res.json({ message: result.message });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

authRouter.post("/password/verify", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ code: z.string().min(4) }).parse(req.body);
    if (!req.session.otpChallengeId) throw new Error("Invalid or expired verification code.");
    const userId = await verifyOtp(req.session.otpChallengeId, body.code, "password_reset", req.sessionID);
    const grant = await prisma.passwordResetGrant.create({
      data: { userId, sessionKey: req.sessionID, expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
    });
    req.session.passwordResetGrantId = grant.id;
    req.session.otpChallengeId = undefined;
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Verification failed." });
  }
});

authRouter.post("/password/reset", loginLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({ password: z.string().min(1) }).parse(req.body);
    assertStrongPassword(body.password);
    const grantId = req.session.passwordResetGrantId;
    if (!grantId) throw new Error("Password reset is not authorized.");
    const grant = await prisma.passwordResetGrant.findUnique({ where: { id: grantId } });
    if (!grant || grant.consumedAt || grant.expiresAt < new Date() || grant.sessionKey !== req.sessionID) {
      throw new Error("Password reset is not authorized.");
    }
    await prisma.user.update({ where: { id: grant.userId }, data: { passwordHash: await hashPassword(body.password) } });
    await prisma.passwordResetGrant.update({ where: { id: grant.id }, data: { consumedAt: new Date() } });
    req.session.passwordResetGrantId = undefined;
    await revokeUserSessions(grant.userId);
    await logActivity({ actorId: grant.userId, event: "password_reset", message: "Password reset" });
    const user = await prisma.user.findUnique({ where: { id: grant.userId } });
    if (user) await sendRenderedMail(user.email, passwordChangedEmail({ firstName: user.firstName, changedAt: new Date() }));
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof z.ZodError ? "Check the submitted fields and try again." : error instanceof Error ? error.message : "Reset failed." });
  }
});

authRouter.post("/activate", loginLimit, requireCsrf, async (req, res) => {
  try {
  const body = z.object({ token: z.string().min(20), password: z.string().min(1) }).parse(req.body);
  assertStrongPassword(body.password);
  const invitation = await prisma.accountInvitation.findUnique({ where: { tokenHash: hashToken(body.token) } });
  if (!invitation || invitation.consumedAt || invitation.expiresAt < new Date()) {
    res.status(400).json({ error: "This activation link is invalid or expired." });
    return;
  }
  await prisma.user.update({
    where: { id: invitation.userId },
    data: { passwordHash: await hashPassword(body.password), accountStatus: "ACTIVE", isActive: true, emailVerified: true },
  });
  await prisma.accountInvitation.update({ where: { id: invitation.id }, data: { consumedAt: new Date() } });
  await prisma.subscriptionApplication.updateMany({
    where: { client: { userId: invitation.userId } },
    data: { status: "activated", activatedAt: new Date() },
  });
  await prisma.subscription.updateMany({
    where: { client: { userId: invitation.userId }, status: "pending" },
    data: { status: "active" },
  });
  const activated = await prisma.user.findUnique({
    where: { id: invitation.userId },
    include: { clientProfile: { include: { subscriptions: { orderBy: { createdAt: "desc" }, take: 1 } } } },
  });
  const subscription = activated?.clientProfile?.subscriptions[0];
  if (activated?.clientProfile && subscription) {
    await sendRenderedMail(activated.email, subscriptionActivatedEmail({
      clientName: activated.firstName || activated.clientProfile.companyName,
      packageName: subscription.packageSnapshotName,
      status: subscription.status,
    }));
  }
  res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error && !(error instanceof z.ZodError) ? error.message : "Check the submitted fields and try again." });
  }
});

authRouter.post("/profile", requireAuth, requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    if (req.body.userId && req.body.userId !== user.id) {
      res.status(403).json({ error: "You can only update your own profile." });
      return;
    }
    const body = z.object({
      firstName: z.string().min(1),
      lastName: z.string().optional(),
      phone: z.string().optional(),
      dateOfBirth: z.string().nullable().optional(),
    }).parse(req.body);
    const dateOfBirth = validateDateOfBirth(body.dateOfBirth ?? "");
    await prisma.user.update({
      where: { id: user.id },
      data: {
        firstName: body.firstName,
        lastName: body.lastName || "",
        phone: body.phone || "",
        dateOfBirth: dateOfBirth ? dateOnlyToUtc(dateOfBirth) : null,
      },
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Profile update failed." });
  }
});

authRouter.post("/profile/image", requireAuth, requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const user = currentUser(req);
    if (req.body.userId && req.body.userId !== user.id) {
      res.status(403).json({ error: "You can only update your own profile picture." });
      return;
    }
    if (!req.file) throw new Error("No file selected.");
    classifyProfileImage(req.file.originalname, req.file.size);
    try {
      assertProfileImageBytes(req.file.path);
    } catch (error) {
      fs.unlinkSync(req.file.path);
      throw error;
    }
    if (user.profileImage && fs.existsSync(user.profileImage)) fs.unlinkSync(user.profileImage);
    const updated = await prisma.user.update({ where: { id: user.id }, data: { profileImage: req.file.path } });
    res.json({ ok: true, profileImage: `/api/files/profile/${user.id}?v=${updated.updatedAt.getTime()}` });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Upload failed." });
  }
});

authRouter.post("/profile/logo", requireAuth, requireCsrf, upload.single("file"), async (req, res) => {
  try {
    const user = currentUser(req);
    if (user.role !== "CLIENT" || !user.clientProfile) {
      res.status(403).json({ error: "Only a client can update a company logo." });
      return;
    }
    if (!req.file) throw new Error("No file selected.");
    classifyProfileImage(req.file.originalname, req.file.size);
    try {
      assertProfileImageBytes(req.file.path);
    } catch (error) {
      fs.unlinkSync(req.file.path);
      throw error;
    }
    if (user.clientProfile.companyLogo && fs.existsSync(user.clientProfile.companyLogo)) fs.unlinkSync(user.clientProfile.companyLogo);
    const updated = await prisma.clientProfile.update({ where: { id: user.clientProfile.id }, data: { companyLogo: req.file.path } });
    res.json({ ok: true, companyLogo: `/api/files/logo/${updated.id}?v=${Date.now()}` });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Upload failed." });
  }
});

authRouter.post("/profile/image/remove", requireAuth, requireCsrf, async (req, res) => {
  const user = currentUser(req);
  if (req.body.userId && req.body.userId !== user.id) {
    res.status(403).json({ error: "You can only update your own profile picture." });
    return;
  }
  if (user.profileImage && fs.existsSync(user.profileImage)) fs.unlinkSync(user.profileImage);
  await prisma.user.update({ where: { id: user.id }, data: { profileImage: null } });
  res.json({ ok: true });
});

const passwordChangeLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 5 : 40,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.post("/password/change-request", requireAuth, requireCsrf, passwordChangeLimit, async (req, res) => {
  const user = currentUser(req);
  const result = await requestPasswordChange(user);
  res.json({
    ok: true,
    maskedEmail: result.maskedEmail,
    message: "A secure password-change link was sent to your registered email address. Check your inbox.",
  });
});

authRouter.get("/password/change-link/:token", async (req, res) => {
  const inspection = await inspectPasswordChangeToken(String(req.params.token || ""));
  res.json({ status: inspection.status });
});

authRouter.post("/password/change-link", requireCsrf, passwordChangeLimit, async (req, res) => {
  try {
    const body = z.object({ token: z.string().min(20), password: z.string().min(1) }).parse(req.body);
    assertStrongPassword(body.password);
    await completePasswordChange(body.token, body.password);
    req.session.destroy(() => undefined);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof z.ZodError ? "Check the submitted fields and try again." : error instanceof Error ? error.message : "Password change failed." });
  }
});

authRouter.post("/password/change", requireAuth, requireCsrf, async (_req, res) => {
  res.status(400).json({ error: "Password changes now require a secure email link from account settings." });
});

authRouter.post("/mfa/setup", requireAuth, requireCsrf, async (req, res) => {
  const user = currentUser(req);
  const secret = generateTotpSecret();
  await prisma.user.update({ where: { id: user.id }, data: { mfaSecret: encryptSecret(secret), mfaEnabled: false, mfaConfirmedAt: null } });
  await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: "mfa.setup_started" });
  res.json({ secret, otpauthUrl: otpauthUrl(user.email, secret) });
});

authRouter.post("/mfa/confirm", requireAuth, requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const body = z.object({ code: z.string().min(6) }).parse(req.body);
    if (!user.mfaSecret) throw new Error("Start multi-factor setup first.");
    if (!verifyTotp(decryptSecret(user.mfaSecret), body.code)) throw new Error("Invalid verification code.");
    const recoveryCodes = generateRecoveryCodes();
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: true, mfaConfirmedAt: new Date() } }),
      prisma.mfaRecoveryCode.deleteMany({ where: { userId: user.id } }),
      prisma.mfaRecoveryCode.createMany({ data: recoveryCodes.map((code) => ({ userId: user.id, codeHash: hashRecoveryCode(code) })) }),
    ]);
    req.session.mfaVerified = true;
    req.session.authenticatedAt = Date.now();
    await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: "mfa.enabled" });
    res.json({ ok: true, recoveryCodes, portal: portalForRole(user.role), csrfToken: req.session.csrfToken });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Verification failed." });
  }
});

authRouter.post("/mfa/verify", requireAuth, requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    const body = z.object({ code: z.string().min(6) }).parse(req.body);
    const keys = throttleKeys("mfa", String(req.ip || ""), user.email);
    await assertNotThrottled(keys);
    const totpOk = Boolean(user.mfaSecret && verifyTotp(decryptSecret(user.mfaSecret), body.code));
    const recoveryOk = totpOk ? false : await consumeRecoveryCode(user.id, body.code);
    if (!totpOk && !recoveryOk) {
      await recordAuthFailure(keys);
      await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: "mfa.verify", outcome: "failure" });
      throw new Error("Invalid verification code.");
    }
    await clearAuthFailures(keys);
    req.session.mfaVerified = true;
    req.session.authenticatedAt = Date.now();
    await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: recoveryOk ? "mfa.recovery_used" : "mfa.verify" });
    res.json({ portal: portalForRole(user.role), csrfToken: req.session.csrfToken });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Verification failed." });
  }
});

authRouter.post("/mfa/disable", requireAuth, requireCsrf, async (req, res) => {
  try {
    const user = currentUser(req);
    if (!user.mfaEnabled || !user.mfaSecret) throw new Error("Authentication is already disabled.");
    const body = z.object({ password: z.string().min(1), code: z.string().min(6) }).parse(req.body);
    if (!(await verifyPassword(body.password, user.passwordHash))) throw new Error("Current password is incorrect.");
    const totpOk = verifyTotp(decryptSecret(user.mfaSecret), body.code);
    const recoveryOk = totpOk ? false : await consumeRecoveryCode(user.id, body.code);
    if (!totpOk && !recoveryOk) throw new Error("Invalid verification code.");
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: false, mfaSecret: null, mfaConfirmedAt: null } }),
      prisma.mfaRecoveryCode.deleteMany({ where: { userId: user.id } }),
    ]);
    req.session.mfaVerified = true;
    await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: "mfa.disabled" });
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Unable to disable authentication." });
  }
});

authRouter.get("/sessions", requireAuth, async (req, res) => {
  const user = currentUser(req);
  const rows = await prisma.session.findMany();
  const sessions = rows.flatMap((row) => {
    try {
      const data = JSON.parse(row.data) as { userId?: string };
      if (data.userId !== user.id) return [];
      return [{ id: row.sid.slice(0, 8), current: row.sid === req.sessionID, expiresAt: row.expiresAt }];
    } catch {
      return [];
    }
  });
  res.json({ rows: sessions });
});

authRouter.post("/sessions/revoke", requireAuth, requireCsrf, async (req, res) => {
  const user = currentUser(req);
  const body = z.object({ id: z.string().min(4) }).parse(req.body);
  const rows = await prisma.session.findMany();
  for (const row of rows) {
    try {
      const data = JSON.parse(row.data) as { userId?: string };
      if (data.userId === user.id && row.sid.startsWith(body.id) && row.sid !== req.sessionID) {
        await prisma.session.delete({ where: { sid: row.sid } });
      }
    } catch {
      // Ignore malformed session rows.
    }
  }
  await logSecurityEvent({ req, actorId: user.id, subjectId: user.id, event: "session.revoked" });
  res.json({ ok: true });
});
