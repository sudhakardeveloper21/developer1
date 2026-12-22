import { describe, expect, it } from "vitest";
import { readDemoPassword } from "../demoCredentials";
import { createRoleSession } from "./session";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);
const demoPassword = readDemoPassword();

async function login(agent: any, email: string, password = demoPassword) {
  const csrf = await agent.get("/api/auth/csrf");
  const response = await agent.post("/api/auth/login").set("x-csrf-token", csrf.body.csrfToken).send({ email, password });
  return { csrf: csrf.body.csrfToken as string, response };
}

describe.skipIf(!databaseReady || !demoPassword)("csrf and assignment", () => {
  it("accepts a fresh login after logout without reusing the previous CSRF token", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const app = await createApp();
    const agent = request.agent(app);
    const first = await login(agent, "coastal@demo.contentclub.example");
    expect(first.response.status).toBe(200);
    expect(first.response.body.csrfToken).toBeTruthy();
    expect(first.response.body.csrfToken).not.toBe(first.csrf);
    const afterLogin = await agent.get("/api/auth/csrf");
    const logout = await agent.post("/api/auth/logout").set("x-csrf-token", afterLogin.body.csrfToken).send({});
    expect(logout.status).toBe(200);
    const stale = await agent.post("/api/auth/login").set("x-csrf-token", first.csrf).send({
      email: "coastal@demo.contentclub.example",
      password: demoPassword,
    });
    expect(stale.status).toBe(403);
    const fresh = await agent.get("/api/auth/csrf");
    const second = await agent.post("/api/auth/login").set("x-csrf-token", fresh.body.csrfToken).send({
      email: "coastal@demo.contentclub.example",
      password: demoPassword,
    });
    expect(second.status).toBe(200);
    const thirdCsrf = await agent.get("/api/auth/csrf");
    await agent.post("/api/auth/logout").set("x-csrf-token", thirdCsrf.body.csrfToken).send({});
    const again = await agent.get("/api/auth/csrf");
    const third = await agent.post("/api/auth/login").set("x-csrf-token", again.body.csrfToken).send({
      email: "coastal@demo.contentclub.example",
      password: demoPassword,
    });
    expect(third.status).toBe(200);
  });

  it("lists eligible employees and assigns an isolated task inside the same organization", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const { hashPassword } = await import("../../server/src/auth/passwords");
    const stamp = Date.now();
    const producerPassword = `Qa${stamp}Prod9`;
    const adminUser = await prisma.user.findUnique({ where: { email: "180030633cse@gmail.com" }, include: { administratorProfile: true, employeeProfile: true } });
    const organizationId = adminUser?.administratorProfile?.organizationId || adminUser?.employeeProfile?.organizationId;
    expect(organizationId).toBeTruthy();
    const service = await prisma.service.findFirst();
    const pack = await prisma.package.findFirst({ where: { serviceId: service!.id } });
    expect(service && pack).toBeTruthy();
    const producerUser = await prisma.user.create({
      data: { email: `qa-producer-${stamp}@example.com`, passwordHash: await hashPassword(producerPassword), firstName: "QA", lastName: "Producer", role: "PRODUCER", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
    });
    const producer = await prisma.employeeProfile.create({
      data: { userId: producerUser.id, organizationId, publicId: `EMP-QA-${stamp}`, skills: "", employmentStatus: "active" },
    });
    const clientUser = await prisma.user.create({
      data: { email: `qa-client-${stamp}@example.com`, passwordHash: await hashPassword(producerPassword), firstName: "QA", lastName: "Client", role: "CLIENT", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
    });
    const client = await prisma.clientProfile.create({
      data: { userId: clientUser.id, organizationId, publicId: `CLT-QA-${stamp}`, companyName: "QA Client", address: "", billingAddress: "", notes: "" },
    });
    const order = await prisma.order.create({
      data: {
        publicId: `ORD-QA-${stamp}`,
        title: "QA Order",
        organizationId,
        clientId: client.id,
        serviceId: service!.id,
        packageId: pack!.id,
        requirements: "",
        referenceLinks: "",
        deliverablesSnapshot: [],
      },
    });
    const task = await prisma.task.create({
      data: {
        publicId: `TSK-QA-${stamp}`,
        organizationId,
        orderId: order.id,
        clientId: client.id,
        serviceId: service!.id,
        title: "QA assignment task",
        description: "Isolated assignment test",
        targetAudience: "",
        contentObjective: "",
        referenceLinks: "",
        brandGuidelines: "",
        specialInstructions: "",
        internalNotes: "",
        status: "submitted",
      },
    });
    try {
      const app = await createApp();
      const studio = request.agent(app);
      const studioLogin = await login(studio, "studio@demo.contentclub.example");
      expect(studioLogin.response.status).toBe(200);
      expect((await studio.get("/api/employee/assignable-employees")).status).toBe(403);
      expect((await studio.get("/api/admin/clients")).status).toBe(403);
      expect((await studio.get("/api/employee/payments")).status).toBe(403);
      expect((await studio.get("/api/employee/clients")).status).toBe(403);
      expect((await studio.get("/api/employee/packages")).status).toBe(403);
      expect((await studio.get("/api/employee/employees")).status).toBe(403);
      const admin = await createRoleSession("180030633cse@gmail.com");
      const employees = await request(app).get("/api/admin/assignable-employees").set("Cookie", admin.cookie);
      expect(employees.status).toBe(200);
      expect(employees.body.rows.some((row: { id: string; email: string }) => row.id === producer.id && row.email === producerUser.email)).toBe(true);
      const clients = await request(app).get("/api/admin/clients").set("Cookie", admin.cookie);
      expect(JSON.stringify(clients.body)).not.toContain("passwordHash");
      expect(JSON.stringify(clients.body)).not.toContain("dateOfBirth");
      const assigned = await request(app).post(`/api/admin/tasks/${task.publicId}/assign`).set("Cookie", admin.cookie).set("x-csrf-token", admin.csrfToken).send({
        assignedEmployeeId: producer.id,
        instructions: "Please produce the first draft.",
      });
      expect(assigned.status).toBe(200);
      expect(assigned.body.assignedEmployeeId).toBe(producer.id);
      const producerAgent = request.agent(app);
      const producerLogin = await login(producerAgent, producerUser.email, producerPassword);
      expect(producerLogin.response.status).toBe(200);
      const mine = await producerAgent.get("/api/employee/tasks");
      expect(mine.body.rows.some((row: { publicId: string }) => row.publicId === task.publicId)).toBe(true);
    } finally {
      await prisma.taskAssignmentHistory.deleteMany({ where: { taskId: task.id } });
      await prisma.taskStatusHistory.deleteMany({ where: { taskId: task.id } });
      await prisma.inAppNotification.deleteMany({ where: { relatedPublicId: task.publicId } });
      await prisma.task.delete({ where: { id: task.id } });
      await prisma.order.delete({ where: { id: order.id } });
      await prisma.clientProfile.delete({ where: { id: client.id } });
      await prisma.employeeProfile.delete({ where: { id: producer.id } });
      await prisma.user.deleteMany({ where: { id: { in: [producerUser.id, clientUser.id] } } });
    }
  });

  it("rejects a client task created against another client's order", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const app = await createApp();
    const coastal = request.agent(app);
    await login(coastal, "coastal@demo.contentclub.example");
    const other = await prisma.order.findFirst({
      where: { client: { user: { email: { not: "coastal@demo.contentclub.example" } } } },
    });
    if (!other) return;
    const csrf = await coastal.get("/api/auth/csrf");
    const created = await coastal.post("/api/client/tasks").set("x-csrf-token", csrf.body.csrfToken).send({
      orderId: other.publicId,
      title: "Cross client task",
      description: "Should be rejected",
    });
    expect(created.status).toBe(403);
  });
});
