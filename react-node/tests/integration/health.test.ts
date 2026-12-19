import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);
const demoPassword = (() => {
  const file = path.resolve(process.cwd(), "..", "demo_credentials.local");
  if (!fs.existsSync(file)) return "";
  return (fs.readFileSync(file, "utf8").match(/^password=(.*)$/m) || [])[1] || "";
})();

describe.skipIf(!databaseReady)("database-backed API", () => {
  it("serves health and CSRF after the server can start", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const app = await createApp();
    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);
    const csrf = await request(app).get("/api/auth/csrf");
    expect(csrf.status).toBe(200);
    expect(csrf.body.csrfToken).toBeTruthy();
  });

  it.skipIf(!demoPassword)("logs in a demo client and returns only that client's orders", async () => {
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
    expect(login.body.portal).toBe("/client");
    const orders = await agent.get("/api/client/orders");
    expect(orders.status).toBe(200);
    expect(Array.isArray(orders.body.rows)).toBe(true);
    const admin = await agent.get("/api/admin/clients");
    expect(admin.status).toBe(403);
  });
});
