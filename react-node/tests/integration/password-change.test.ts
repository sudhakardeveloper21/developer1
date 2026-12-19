import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);
const demoPassword = (() => {
  const file = path.resolve(process.cwd(), "..", "demo_credentials.local");
  if (!fs.existsSync(file)) return "";
  return (fs.readFileSync(file, "utf8").match(/^password=(.*)$/m) || [])[1] || "";
})();

describe.skipIf(!databaseReady)("password change and analytics isolation", () => {
  it("requests a password-change link for the authenticated account only", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const app = await createApp();
    const { hashPassword } = await import("../../server/src/auth/passwords");
    const email = `qa-change-${Date.now()}@example.com`;
    const password = "OriginalPass1";
    const user = await prisma.user.create({
      data: { email, passwordHash: await hashPassword(password), firstName: "QA", lastName: "Change", role: "CLIENT", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
    });
    const agent = request.agent(app);
    const csrf = await agent.get("/api/auth/csrf");
    const login = await agent.post("/api/auth/login").set("x-csrf-token", csrf.body.csrfToken).send({ email, password });
    expect(login.status).toBe(200);
    const nextCsrf = await agent.get("/api/auth/csrf");
    const change = await agent.post("/api/auth/password/change-request").set("x-csrf-token", nextCsrf.body.csrfToken).send({ email: "other@example.com" });
    expect(change.status).toBe(200);
    expect(change.body.maskedEmail).toContain("***@");
    expect(JSON.stringify(change.body)).not.toContain("other@example.com");
    const invitation = await prisma.accountInvitation.findFirst({ where: { userId: user.id, purpose: "password_change" }, orderBy: { createdAt: "desc" } });
    expect(invitation?.tokenHash).toHaveLength(64);
    expect(invitation?.consumedAt).toBeNull();
    await prisma.accountInvitation.deleteMany({ where: { userId: user.id } });
    await prisma.activityLog.deleteMany({ where: { actorId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("rejects expired and reused password-change tokens and revokes sessions", async () => {
    const { prisma } = await import("../../server/src/db");
    const { hashPassword, verifyPassword } = await import("../../server/src/auth/passwords");
    const { hashToken } = await import("../../server/src/services/subscriptions");
    const { completePasswordChange, inspectPasswordChangeToken } = await import("../../server/src/services/passwordChange");
    const email = `qa-password-${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: { email, passwordHash: await hashPassword("OriginalPass1"), firstName: "QA", lastName: "Password", role: "CLIENT", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
    });
    const expiredToken = crypto.randomBytes(32).toString("hex");
    await prisma.accountInvitation.create({
      data: { userId: user.id, tokenHash: hashToken(expiredToken), purpose: "password_change", expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await inspectPasswordChangeToken(expiredToken)).status).toBe("expired");
    const token = crypto.randomBytes(32).toString("hex");
    await prisma.accountInvitation.create({
      data: { userId: user.id, tokenHash: hashToken(token), purpose: "password_change", expiresAt: new Date(Date.now() + 20 * 60 * 1000) },
    });
    await prisma.session.create({ data: { sid: `qa-${user.id}`, data: JSON.stringify({ userId: user.id }), expiresAt: new Date(Date.now() + 86400000) } });
    await completePasswordChange(token, "UpdatedPass1");
    const updated = await prisma.user.findUnique({ where: { id: user.id } });
    expect(await verifyPassword("UpdatedPass1", updated!.passwordHash)).toBe(true);
    expect((await inspectPasswordChangeToken(token)).status).toBe("used");
    expect(await prisma.session.findUnique({ where: { sid: `qa-${user.id}` } })).toBeNull();
    await expect(completePasswordChange(token, "AnotherPass1")).rejects.toThrow(/already been used/);
    await prisma.accountInvitation.deleteMany({ where: { userId: user.id } });
    await prisma.activityLog.deleteMany({ where: { actorId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("keeps client analytics inside the authenticated client record", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const app = await createApp();
    const agent = request.agent(app);
    const csrf = await agent.get("/api/auth/csrf");
    const login = await agent.post("/api/auth/login").set("x-csrf-token", csrf.body.csrfToken).send({
      email: "coastal@demo.contentclub.example",
      password: demoPassword,
    });
    expect(login.status).toBe(200);
    const analytics = await agent.get("/api/client/analytics?preset=last_30");
    expect(analytics.status).toBe(200);
    expect(analytics.body.kpis.clients).toBe(1);
    const admin = await agent.get("/api/admin/analytics");
    expect(admin.status).toBe(403);
  });
});
