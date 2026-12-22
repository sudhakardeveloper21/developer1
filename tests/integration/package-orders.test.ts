import { describe, expect, it } from "vitest";
import { createRoleSession } from "./session";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);

describe.skipIf(!databaseReady)("package order templates", () => {
  it("lets admin configure package orders and generates independent client orders on approval", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const app = await createApp();
    const admin = await createRoleSession("180030633cse@gmail.com");
    const agent = request.agent(app);
    const stamp = Date.now();

    const packages = await agent.get("/api/admin/packages").set("Cookie", admin.cookie);
    expect(packages.status).toBe(200);
    const spark = (packages.body.rows || []).find((row: { slug: string }) => row.slug === "spark") || packages.body.rows[0];
    expect(spark?.slug).toBeTruthy();

    const created = await agent
      .post(`/api/admin/packages/${spark.slug}/order-templates`)
      .set("Cookie", admin.cookie)
      .set("x-csrf-token", admin.csrfToken)
      .send({
        name: `QA template ${stamp}`,
        description: "Independent package order",
        quantity: 1,
        deliverableRequirements: "Hero image",
        turnaroundDays: 5,
        isActive: true,
      });
    expect(created.status).toBe(201);

    const detail = await agent.get(`/api/admin/packages/${spark.slug}`).set("Cookie", admin.cookie);
    expect(detail.status).toBe(200);
    expect((detail.body.row.orderTemplates || []).some((row: { name: string }) => row.name === `QA template ${stamp}`)).toBe(true);

    const adminUser = await prisma.user.findUnique({
      where: { email: "180030633cse@gmail.com" },
      include: { administratorProfile: true },
    });
    const pkg = await prisma.package.findFirst({ where: { slug: spark.slug } });
    expect(adminUser?.administratorProfile?.organizationId).toBeTruthy();
    expect(pkg).toBeTruthy();
    const application = await prisma.subscriptionApplication.create({
      data: {
        publicId: `APP-QA-${stamp}`,
        organizationId: adminUser!.administratorProfile!.organizationId,
        fullName: "QA Client",
        businessName: `QA Co ${stamp}`,
        email: `qa-package-${stamp}@example.com`,
        whatsapp: "9999999999",
        serviceId: pkg!.serviceId,
        packageId: pkg!.id,
        priceSnapshot: pkg!.basePrice,
        gstSnapshot: Number(pkg!.basePrice) * Number(pkg!.gstRate) / 100,
        requirements: "Need package orders",
        adminNotes: "",
        status: "new",
      },
    });
    const applicationId = application.publicId;

    const approved = await agent
      .post(`/api/admin/subscription-requests/${applicationId}/action`)
      .set("Cookie", admin.cookie)
      .set("x-csrf-token", admin.csrfToken)
      .send({ action: "approve", validityDays: 30 });
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);

    const approvedApplication = await prisma.subscriptionApplication.findUnique({ where: { publicId: applicationId } });
    expect(approvedApplication?.subscriptionId).toBeTruthy();
    const orders = await prisma.order.findMany({ where: { subscriptionId: approvedApplication!.subscriptionId! } });
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((order) => Number(order.total) === 0)).toBe(true);
    expect(orders.some((order) => order.title === `QA template ${stamp}`)).toBe(true);

    await prisma.order.deleteMany({ where: { subscriptionId: approvedApplication!.subscriptionId! } });
    await prisma.packageOrderTemplate.deleteMany({ where: { name: `QA template ${stamp}` } });
    await prisma.subscriptionApplication.delete({ where: { id: application.id } }).catch(() => undefined);
  });
});
