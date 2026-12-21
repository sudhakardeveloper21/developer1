import crypto from "node:crypto";
import { prisma } from "../db.js";
import { loginOtpEmail, passwordResetOtpEmail } from "../email/templates.js";
import { sendRenderedMail } from "./mail.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function digest(code: string) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function issueOtp(email: string, purpose: "login" | "password_reset", sessionKey: string) {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  const generic = "If your account is eligible, a verification code has been sent to your email address.";
  if (!user || user.accountStatus !== "ACTIVE" || !user.isActive) {
    return { message: generic, challengeId: null as string | null };
  }
  const latest = await prisma.otpChallenge.findFirst({
    where: { email: normalized, purpose, consumedAt: null, invalidatedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (latest && Date.now() - latest.lastSentAt.getTime() < OTP_RESEND_MS) {
    throw new Error("Please wait before requesting another code.");
  }
  await prisma.otpChallenge.updateMany({
    where: { email: normalized, purpose, consumedAt: null, invalidatedAt: null },
    data: { invalidatedAt: new Date() },
  });
  const code = String(crypto.randomInt(100000, 999999));
  const challenge = await prisma.otpChallenge.create({
    data: {
      email: normalized,
      userId: user.id,
      purpose,
      otpDigest: digest(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
      sessionKey,
    },
  });
  const expiresIn = "5 minutes";
  const rendered = purpose === "login"
    ? loginOtpEmail({ firstName: user.firstName, code, expiresIn })
    : passwordResetOtpEmail({ firstName: user.firstName, code, expiresIn });
  await sendRenderedMail(normalized, rendered);
  return { message: generic, challengeId: challenge.id };
}

export async function verifyOtp(challengeId: string, code: string, purpose: string, sessionKey: string) {
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: challengeId } });
  if (!challenge || challenge.purpose !== purpose || challenge.consumedAt || challenge.invalidatedAt) {
    throw new Error("Invalid or expired verification code.");
  }
  if (challenge.sessionKey && challenge.sessionKey !== sessionKey) {
    throw new Error("Invalid or expired verification code.");
  }
  if (challenge.expiresAt < new Date()) throw new Error("Invalid or expired verification code.");
  if (challenge.attemptCount >= OTP_MAX_ATTEMPTS) throw new Error("Too many incorrect attempts. Request a new code to continue.");
  const ok = challenge.otpDigest === digest(code.trim());
  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { attemptCount: { increment: 1 }, consumedAt: ok ? new Date() : null },
  });
  if (!ok) throw new Error("Invalid or expired verification code.");
  if (!challenge.userId) throw new Error("Invalid or expired verification code.");
  return challenge.userId;
}
