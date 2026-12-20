import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);

describe.skipIf(!databaseReady)("profile settings", () => {
  it("saves and clears DOB for an isolated account and rejects another user's update", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const { hashPassword } = await import("../../server/src/auth/passwords");
    const email = `qa-profile-${Date.now()}@example.com`;
    const password = `Qa${crypto.randomBytes(6).toString("hex")}9`;
    const user = await prisma.user.create({
      data: { email, passwordHash: await hashPassword(password), firstName: "QA", lastName: "Profile", role: "CLIENT", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
    });
    const app = await createApp();
    const agent = request.agent(app);
    try {
    const csrf = await agent.get("/api/auth/csrf");
    const login = await agent.post("/api/auth/login").set("x-csrf-token", csrf.body.csrfToken).send({ email, password });
    expect(login.status).toBe(200);
    const nextCsrf = await agent.get("/api/auth/csrf");
    const saved = await agent.post("/api/auth/profile").set("x-csrf-token", nextCsrf.body.csrfToken).send({
      firstName: "QA",
      lastName: "Profile",
      phone: "9999999999",
      dateOfBirth: "1991-04-08",
    });
    expect(saved.status).toBe(200);
    const me = await agent.get("/api/auth/me");
    expect(me.body.dateOfBirth).toBe("1991-04-08");
    const future = await agent.post("/api/auth/profile").set("x-csrf-token", nextCsrf.body.csrfToken).send({
      firstName: "QA",
      dateOfBirth: "2099-01-01",
    });
    expect(future.status).toBe(400);
    const other = await agent.post("/api/auth/profile").set("x-csrf-token", nextCsrf.body.csrfToken).send({
      userId: "someone-else",
      firstName: "QA",
      dateOfBirth: "1991-04-08",
    });
    expect(other.status).toBe(403);
    const cleared = await agent.post("/api/auth/profile").set("x-csrf-token", nextCsrf.body.csrfToken).send({
      firstName: "QA",
      lastName: "Profile",
      dateOfBirth: null,
    });
    expect(cleared.status).toBe(200);
    expect((await agent.get("/api/auth/me")).body.dateOfBirth).toBe("");
    const gif = await agent.post("/api/auth/profile/image").set("x-csrf-token", nextCsrf.body.csrfToken).attach("file", Buffer.from("GIF89a"), "avatar.gif");
    expect(gif.status).toBe(400);
    } finally {
      await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
    }
  });
});
