import crypto from "node:crypto";
import { describe, expect, it } from "vitest";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);

async function superAdminSession() {
  const { prisma } = await import("../../server/src/db");
  const admin = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN", deletedAt: null, isActive: true } });
  if (!admin) throw new Error("Super Admin is required for linked delete tests.");
  const sid = crypto.randomBytes(24).toString("hex");
  const csrfToken = crypto.randomBytes(24).toString("hex");
  await prisma.$executeRaw`
    INSERT INTO sessions (sid, data, expires_at)
    VALUES (${sid}, ${JSON.stringify({
      cookie: { originalMaxAge: 1209600000, expires: new Date(Date.now() + 1209600000).toISOString(), httpOnly: true, path: "/", sameSite: "lax" },
      userId: admin.id,
      csrfToken,
      mfaVerified: true,
      authenticatedAt: Date.now(),
      lastSeenAt: Date.now(),
    })}, ${new Date(Date.now() + 1209600000)})
  `;
  const signature = (await import("cookie-signature")) as { sign: (value: string, secret: string) => string };
  return {
    cookie: `cc.sid=s:${signature.sign(sid, process.env.SESSION_SECRET || "")}`,
    csrfToken,
    admin,
  };
}

describe.skipIf(!databaseReady)("linked admin deletes", () => {
  it("deletes a linked client and shows Deleted on the remaining order", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const { nextPublicId } = await import("../../server/src/services/ids");
    const app = await createApp();
    const session = await superAdminSession();
    const stamp = Date.now();
    const adminProfile = await prisma.administratorProfile.findFirst({ where: { userId: session.admin.id } });
    const organizationId = adminProfile?.organizationId;
    expect(organizationId).toBeTruthy();
    const pkg = await prisma.package.findFirst({ where: { publicationStatus: "published" } }) || await prisma.package.findFirst();
    expect(pkg).toBeTruthy();

    const user = await prisma.user.create({
      data: {
        email: `linked-client-${stamp}@example.com`,
        firstName: "Linked",
        lastName: "Client",
        role: "CLIENT",
        accountStatus: "ACTIVE",
        isActive: true,
        emailVerified: true,
      },
    });
    const client = await prisma.clientProfile.create({
      data: {
        userId: user.id,
        organizationId: organizationId!,
        publicId: await nextPublicId("CLT"),
        companyName: `Linked Business ${stamp}`,
        address: "",
        billingAddress: "",
        notes: "",
      },
    });
    const order = await prisma.order.create({
      data: {
        publicId: await nextPublicId("ORD"),
        title: `Linked order ${stamp}`,
        organizationId: organizationId!,
        clientId: client.id,
        serviceId: pkg!.serviceId,
        packageId: pkg!.id,
        packageSnapshotName: pkg!.name,
        packageSnapshotPrice: pkg!.basePrice,
        requirements: "",
        referenceLinks: "",
        lifecycleStage: "requested",
        subtotal: pkg!.basePrice,
        gstAmount: 0,
        total: pkg!.basePrice,
        revisionsAllowed: pkg!.revisionsIncluded,
        turnaroundSnapshot: pkg!.turnaroundDays,
        creditBudgetSnapshot: pkg!.aiCreditBudget,
        deliverablesSnapshot: [],
        createdById: session.admin.id,
      },
    });

    const deleted = await request(app)
      .post(`/api/admin/records/clients/${client.publicId}/delete`)
      .set("Cookie", session.cookie)
      .set("x-csrf-token", session.csrfToken)
      .send({});
    expect(deleted.status).toBe(200);
    expect(deleted.body.ok).toBe(true);

    const remaining = await prisma.order.findUnique({ where: { id: order.id }, include: { client: true } });
    expect(remaining).toBeTruthy();
    expect(remaining?.client.accountStatus).toBe("deleted");

    const listed = await request(app).get(`/api/admin/orders/${order.publicId}`).set("Cookie", session.cookie);
    expect(listed.status).toBe(200);
    expect(listed.body.row.client.companyName).toBe("Deleted");

    await prisma.order.delete({ where: { id: order.id } });
    await prisma.clientProfile.delete({ where: { id: client.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("hard-deletes an unlinked client", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../../server/src/app");
    const { prisma } = await import("../../server/src/db");
    const { nextPublicId } = await import("../../server/src/services/ids");
    const app = await createApp();
    const session = await superAdminSession();
    const stamp = Date.now();
    const adminProfile = await prisma.administratorProfile.findFirst({ where: { userId: session.admin.id } });
    const user = await prisma.user.create({
      data: {
        email: `unlinked-client-${stamp}@example.com`,
        firstName: "Unlinked",
        lastName: "Client",
        role: "CLIENT",
        accountStatus: "ACTIVE",
        isActive: true,
        emailVerified: true,
      },
    });
    const client = await prisma.clientProfile.create({
      data: {
        userId: user.id,
        organizationId: adminProfile!.organizationId,
        publicId: await nextPublicId("CLT"),
        companyName: `Unlinked Business ${stamp}`,
        address: "",
        billingAddress: "",
        notes: "",
      },
    });

    const deleted = await request(app)
      .post(`/api/admin/records/clients/${client.publicId}/delete`)
      .set("Cookie", session.cookie)
      .set("x-csrf-token", session.csrfToken)
      .send({});
    expect(deleted.status).toBe(200);
    expect(await prisma.clientProfile.findUnique({ where: { id: client.id } })).toBeNull();
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
  });
});
