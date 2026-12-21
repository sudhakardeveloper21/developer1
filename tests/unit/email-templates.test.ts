import { describe, expect, it } from "vitest";
import { escapeHtml, formatInr } from "../../server/src/email/escape";
import { loginOtpEmail, paymentEmail, employeeWelcomeEmail, genericNotificationEmail } from "../../server/src/email/templates";
import { smtpFromHeader } from "../../server/src/services/mail";

describe("email templates", () => {
  it("escapes HTML in dynamic content", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    const email = genericNotificationEmail({
      recipientName: "<Admin>",
      title: "Notice",
      message: "Hello <b>world</b>",
    });
    expect(email.html).toContain("Hi &lt;Admin&gt;");
    expect(email.html).toContain("Hello &lt;b&gt;world&lt;/b&gt;");
    expect(email.html).not.toContain("<script>");
  });

  it("renders the login OTP and expiry without logging requirements", () => {
    const email = loginOtpEmail({ firstName: "Asha", code: "482193", expiresIn: "5 minutes" });
    expect(email.subject).toBe("Your Content Club verification code");
    expect(email.html).toContain("482193");
    expect(email.html).toContain("This code expires in 5 minutes.");
    expect(email.text).toContain("482193");
    expect(email.html).toContain("Content Club by Urban Nexus");
  });

  it("formats INR amounts and keeps optional employee fields safe", () => {
    expect(formatInr(11800)).toContain("11,800");
    const payment = paymentEmail({
      kind: "partial",
      clientName: "Priya",
      paymentId: "PAY-0001",
      total: 11800,
      received: 5000,
      outstanding: 6800,
      status: "partial",
    });
    expect(payment.html).toContain("PAY-0001");
    const welcome = employeeWelcomeEmail({
      employeeId: "EMP-0001",
      organizationName: "urban nexus",
      activationUrl: "https://example.test/activate/token",
      expiresIn: "72 hours",
    });
    expect(welcome.html).toContain("Activate My Account");
    expect(welcome.html).toContain("To be assigned");
  });

  it("uses the branded sender display name", () => {
    process.env.SMTP_FROM = "studio@example.test";
    expect(smtpFromHeader()).toContain("Content Club | Urban Nexus");
  });
});
