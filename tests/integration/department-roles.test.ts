import { describe, expect, it } from "vitest";
import { readDemoPassword } from "../demoCredentials";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);
const demoPassword = readDemoPassword();

async function login(agent: any, email: string) {
  const csrf = await agent.get("/api/auth/csrf");
  const response = await agent.post("/api/auth/login").set("x-csrf-token", csrf.body.csrfToken).send({ email, password: demoPassword });
  return { csrf: response.body.csrfToken as string, response };
}

describe.skipIf(!databaseReady || !demoPassword)("department and job role management", () => {
  it("creates departments and department-based job roles, then assigns them to a new employee", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const app = await createApp();
    const agent = request.agent(app);
    const studio = await login(agent, "studio@demo.contentclub.example");
    expect(studio.response.status).toBe(200);

    const stamp = Date.now();
    const department = await agent.post("/api/admin/departments").set("x-csrf-token", studio.csrf).send({
      name: `QA Department ${stamp}`,
      description: "Integration department",
    });
    expect(department.status).toBe(201);
    expect(department.body.id).toBeTruthy();
    expect(department.body.publicId).toMatch(/^DEP-\d{4}$/);

    const jobRole = await agent.post("/api/admin/job-roles").set("x-csrf-token", studio.csrf).send({
      departmentId: department.body.id,
      name: `QA Role ${stamp}`,
      description: "Integration role",
    });
    expect(jobRole.status).toBe(201);
    expect(jobRole.body.publicId).toMatch(/^ROLE-\d{4}$/);

    const otherDepartment = await agent.post("/api/admin/departments").set("x-csrf-token", studio.csrf).send({
      name: `QA Other ${stamp}`,
    });
    expect(otherDepartment.status).toBe(201);
    const mismatch = await agent.post("/api/admin/employees").set("x-csrf-token", studio.csrf).send({
      email: `qa-mismatch-${stamp}@example.com`,
      fullName: "QA Mismatch",
      role: "PRODUCER",
      departmentId: otherDepartment.body.id,
      jobRoleId: jobRole.body.id,
    });
    expect(mismatch.status).toBe(400);

    const created = await agent.post("/api/admin/employees").set("x-csrf-token", studio.csrf).send({
      email: `qa-employee-${stamp}@example.com`,
      fullName: "QA Employee",
      role: "PRODUCER",
      departmentId: department.body.id,
      jobRoleId: jobRole.body.id,
    });
    expect(created.status).toBe(201);
    expect(created.body.departmentId).toBe(department.body.id);
    expect(created.body.jobRoleId).toBe(jobRole.body.id);

    const listed = await agent.get("/api/admin/employees");
    expect(listed.status).toBe(200);
    const match = listed.body.rows.find((row: { publicId: string }) => row.publicId === created.body.publicId);
    expect(match?.assignedDepartment?.name).toBe(`QA Department ${stamp}`);
    expect(match?.assignedJobRole?.name).toBe(`QA Role ${stamp}`);

    const existing = await prisma.employeeProfile.findFirst({ where: { user: { email: "producer@demo.contentclub.example" } } });
    expect(existing).toBeTruthy();
    expect(existing?.departmentId === null || typeof existing?.departmentId === "string").toBe(true);

    await prisma.accountInvitation.deleteMany({ where: { user: { email: { in: [`qa-employee-${stamp}@example.com`, `qa-mismatch-${stamp}@example.com`] } } } });
    await prisma.employeeProfile.deleteMany({ where: { user: { email: `qa-employee-${stamp}@example.com` } } });
    await prisma.user.deleteMany({ where: { email: { in: [`qa-employee-${stamp}@example.com`, `qa-mismatch-${stamp}@example.com`] } } });
    await prisma.jobRole.deleteMany({ where: { id: jobRole.body.id } });
    await prisma.department.deleteMany({ where: { id: { in: [department.body.id, otherDepartment.body.id] } } });
  });

  it("keeps existing employee login and task assignment working", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const app = await createApp();
    const agent = request.agent(app);
    const producer = await login(agent, "producer@demo.contentclub.example");
    expect(producer.response.status).toBe(200);
    expect(producer.response.body.portal).toBe("/employee");
    const tasks = await agent.get("/api/employee/tasks");
    expect(tasks.status).toBe(200);

    const studioAgent = request.agent(app);
    const studio = await login(studioAgent, "studio@demo.contentclub.example");
    expect(studio.response.status).toBe(200);
    const assignable = await studioAgent.get("/api/admin/assignable-employees");
    expect(assignable.status).toBe(200);
    expect(Array.isArray(assignable.body.rows)).toBe(true);
    expect(assignable.body.rows.length).toBeGreaterThan(0);
  });
});
