import nodemailer from "nodemailer";

export function fictionalEmail(email: string): boolean {
  const value = email.toLowerCase();
  return value.endsWith("@demo.contentclub.example") || value.endsWith(".invalid") || value.endsWith("@example.com");
}

export async function sendMail(to: string, subject: string, text: string): Promise<{ status: string; error: string }> {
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
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
    });
    return { status: "sent", error: "" };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message.slice(0, 191) : "send failed" };
  }
}
