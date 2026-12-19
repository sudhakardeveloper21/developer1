import dotenv from "dotenv";
import nodemailer from "nodemailer";

dotenv.config({ quiet: true });
if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
  console.log(JSON.stringify({ ok: false, error: "SMTP is not configured." }));
  process.exit(1);
}
const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
});
try {
  await transport.verify();
  console.log(JSON.stringify({ ok: true, verified: true }));
} catch (error) {
  console.log(JSON.stringify({ ok: false, error: error instanceof Error ? error.message.slice(0, 180) : "SMTP verify failed" }));
  process.exit(1);
}
