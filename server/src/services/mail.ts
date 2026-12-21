import nodemailer from "nodemailer";
import { EMAIL_BRAND } from "../email/brand.js";
import type { RenderedEmail } from "../email/layout.js";

export function fictionalEmail(email: string): boolean {
  const value = email.toLowerCase();
  return value.endsWith("@demo.contentclub.example") || value.endsWith(".invalid") || value.endsWith("@example.com");
}

function senderAddress(): string {
  const raw = (process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();
  const match = raw.match(/<([^>]+)>/);
  return match ? match[1] : raw;
}

export function smtpFromHeader(): string {
  const address = senderAddress();
  return address ? `"${EMAIL_BRAND.senderDisplayName}" <${address}>` : EMAIL_BRAND.senderDisplayName;
}

export async function sendMail(to: string, subject: string, text: string, html?: string): Promise<{ status: string; error: string }> {
  if (fictionalEmail(to)) return { status: "skipped_demo", error: "" };
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    return { status: "failed", error: "SMTP is not configured." };
  }
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
    });
    await transport.sendMail({
      from: smtpFromHeader(),
      to,
      subject,
      text,
      html: html || undefined,
    });
    return { status: "sent", error: "" };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message.slice(0, 191) : "send failed" };
  }
}

export async function sendRenderedMail(to: string, email: RenderedEmail): Promise<{ status: string; error: string }> {
  return sendMail(to, email.subject, email.text, email.html);
}
