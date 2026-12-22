import { expect, test } from "@playwright/test";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { createRoleSession } from "./admin-session";

dotenv.config({ quiet: true });
if (process.env.DB_PASSWORD?.startsWith('"') && process.env.DB_PASSWORD.endsWith('"')) {
  process.env.DB_PASSWORD = process.env.DB_PASSWORD.slice(1, -1);
}
if (process.env.DB_USER && process.env.DB_PASSWORD && process.env.DB_NAME) {
  process.env.DATABASE_URL = `mysql://${encodeURIComponent(process.env.DB_USER)}:${encodeURIComponent(process.env.DB_PASSWORD)}@${process.env.DB_HOST || "127.0.0.1"}:${process.env.DB_PORT || "3306"}/${process.env.DB_NAME}?allowPublicKeyRetrieval=true`;
}

const prisma = new PrismaClient();
const base = process.env.APP_URL || "http://127.0.0.1:3000";
const stamp = Date.now();
const password = `Qa${stamp}Flow9`;
const clientEmail = `qa-flow-client-${stamp}@example.com`;
const producerEmail = `qa-flow-producer-${stamp}@example.com`;

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(admin|employee|client)/);
}

test.describe.configure({ mode: "serial" });

test("confirmed client to admin to employee workflow completes in the browser", async ({ page, browser }) => {
  test.setTimeout(120000);
  const admin = await prisma.user.findUnique({
    where: { email: "180030633cse@gmail.com" },
    include: { administratorProfile: true },
  });
  expect(admin?.administratorProfile?.organizationId).toBeTruthy();
  const organizationId = admin!.administratorProfile!.organizationId;
  const pack = await prisma.package.findFirst({ include: { service: true } });
  expect(pack).toBeTruthy();
  const passwordHash = await bcrypt.hash(password, 12);
  const clientUser = await prisma.user.create({
    data: { email: clientEmail, passwordHash, firstName: "QA", lastName: "Flow", role: "CLIENT", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
  });
  const client = await prisma.clientProfile.create({
    data: { userId: clientUser.id, organizationId, publicId: `CLT-FLOW-${stamp}`, companyName: "QA Flow Client", address: "", billingAddress: "", notes: "" },
  });
  const producerUser = await prisma.user.create({
    data: { email: producerEmail, passwordHash, firstName: "QA", lastName: "Maker", role: "PRODUCER", accountStatus: "ACTIVE", isActive: true, emailVerified: true },
  });
  const producer = await prisma.employeeProfile.create({
    data: { userId: producerUser.id, organizationId, publicId: `EMP-FLOW-${stamp}`, skills: "", employmentStatus: "active" },
  });
  const subscription = await prisma.subscription.create({
    data: {
      publicId: `SUB-FLOW-${stamp}`,
      organizationId,
      clientId: client.id,
      packageId: pack!.id,
      status: "active",
      packageSnapshotName: pack!.name,
      calendarNotes: "",
      deliverablesSnapshot: [],
    },
  });

  const upload = path.join(process.cwd(), "qa-flow-brief.txt");
  fs.writeFileSync(upload, "Homepage reference notes");
  const shotDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "ui-qa", "workflow");
  fs.mkdirSync(shotDir, { recursive: true });
  async function shot(target: import("@playwright/test").Page, name: string) {
    await target.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: true });
  }

  try {
    await login(page, clientEmail);
    await expect(page.getByText("Here's what needs you today.")).toBeVisible();
    await shot(page, "client-home");

    const adminPage = await browser.newPage();
    const session = await createRoleSession("180030633cse@gmail.com");
    await adminPage.context().addCookies([{ name: "cc.sid", value: session.cookie, url: base }]);
    await adminPage.goto("/admin/orders");
    await adminPage.getByRole("button", { name: "Create Order" }).click();
    await expect(adminPage.getByRole("dialog", { name: "Create order" })).toBeVisible();
    await shot(adminPage, "admin-create-order-popup");
    await adminPage.getByPlaceholder("Search clients").click();
    await adminPage.getByPlaceholder("Search clients").fill("QA Flow Client");
    await adminPage.locator("ul button").filter({ hasText: "QA Flow Client" }).click();
    await adminPage.getByPlaceholder("Search packages").click();
    await adminPage.locator("ul button").first().click();
    await adminPage.getByPlaceholder("Title").fill("Website Development");
    await adminPage.getByRole("dialog", { name: "Create order" }).getByRole("button", { name: "Create order" }).click();
    await expect(adminPage.getByRole("dialog", { name: "Create order" })).toHaveCount(0, { timeout: 20000 });
    await expect(adminPage.getByText("Website Development")).toBeVisible();

    const order = await prisma.order.findFirst({ where: { clientId: client.id, title: "Website Development" } });
    expect(order?.publicId).toBeTruthy();
    const task = await prisma.task.create({
      data: {
        publicId: `TSK-FLOW-${stamp}`,
        organizationId,
        orderId: order!.id,
        clientId: client.id,
        serviceId: pack!.serviceId,
        title: "Homepage Design",
        description: "Design the homepage hero and sections.",
        targetAudience: "",
        contentObjective: "",
        referenceLinks: "",
        brandGuidelines: "",
        specialInstructions: "",
        internalNotes: "",
        status: "submitted",
      },
    });
    expect(task.publicId).toBeTruthy();

    await adminPage.goto(`/admin/tasks/${task!.publicId}`);
    await expect(adminPage.getByRole("button", { name: "Assign Employee" })).toBeVisible({ timeout: 15000 });
    await adminPage.getByRole("button", { name: "Assign Employee" }).click();
    await expect(adminPage.getByRole("dialog", { name: "Assign employee" })).toBeVisible();
    await shot(adminPage, "admin-assignment-popup");
    await adminPage.getByPlaceholder("Search employees").click();
    await adminPage.getByPlaceholder("Search employees").fill("QA Maker");
    await adminPage.locator("ul button").filter({ hasText: "QA Maker" }).click();
    await adminPage.getByRole("button", { name: "Assign Task" }).click();
    await expect(adminPage.getByRole("dialog", { name: "Assign employee" })).toHaveCount(0, { timeout: 15000 });
    await expect(adminPage.getByText("QA Maker")).toBeVisible();
    await adminPage.close();

    const producerPage = await browser.newPage();
    await login(producerPage, producerEmail);
    await producerPage.goto(`/employee/tasks/${task!.publicId}`);
    await expect(producerPage.getByRole("button", { name: "Start Task" })).toBeVisible({ timeout: 15000 });
    await producerPage.getByRole("button", { name: "Start Task" }).click();
    await expect(producerPage.getByRole("button", { name: "Start Production" })).toBeVisible();
    await producerPage.getByRole("button", { name: "Start Production" }).click();
    await expect(producerPage.getByText("in production", { exact: true })).toBeVisible();
    await shot(producerPage, "employee-in-production");
    await producerPage.getByRole("button", { name: "Submit for Quality Check" }).click();
    await shot(producerPage, "employee-quality-submit-popup");
    await producerPage.getByLabel("Completed work description").fill("Homepage draft is ready for review.");
    await producerPage.locator("input[type='file']").setInputFiles(upload);
    await producerPage.getByRole("dialog").getByRole("button", { name: "Submit for Quality Check" }).click();
    await expect(producerPage.getByRole("dialog", { name: "Submit for Quality Check" })).toHaveCount(0, { timeout: 20000 });
    await expect.poll(async () => (await prisma.task.findUnique({ where: { id: task!.id } }))?.status).toBe("quality_check");

    const reviewPage = await browser.newPage();
    await reviewPage.context().addCookies([{ name: "cc.sid", value: session.cookie, url: base }]);
    await reviewPage.goto(`/admin/tasks/${task!.publicId}`);
    await shot(reviewPage, "admin-quality-review");
    await reviewPage.getByRole("button", { name: "Reject and Return to Employee" }).click();
    await shot(reviewPage, "admin-rejection-popup");
    await reviewPage.locator("input[name='reason']").fill("Needs tighter spacing");
    await reviewPage.locator("textarea[name='notes']").fill("Increase spacing in the hero.");
    await reviewPage.getByRole("button", { name: "Confirm Rejection" }).click();
    await expect.poll(async () => (await prisma.task.findUnique({ where: { id: task!.id } }))?.status).toBe("rejected");

    await producerPage.reload();
    await expect(producerPage.getByRole("button", { name: "Start corrections" })).toBeVisible({ timeout: 15000 });
    await shot(producerPage, "employee-correction-notes");
    await producerPage.getByRole("button", { name: "Start corrections" }).click();
    await producerPage.getByRole("button", { name: "Submit for Quality Check" }).click();
    await producerPage.getByLabel("Completed work description").fill("Revised homepage with corrected spacing.");
    await producerPage.getByRole("dialog").locator("input[type='file']").setInputFiles(upload);
    await producerPage.getByRole("dialog").getByRole("button", { name: "Submit for Quality Check" }).click();
    await expect(producerPage.getByRole("dialog", { name: "Submit for Quality Check" })).toHaveCount(0, { timeout: 20000 });
    await producerPage.close();

    await reviewPage.reload();
    await shot(reviewPage, "admin-revised-submission");
    await reviewPage.getByRole("button", { name: "Approve and Submit to Client" }).click();
    await expect.poll(async () => (await prisma.task.findUnique({ where: { id: task!.id } }))?.status).toBe("submitted_to_client");
    await reviewPage.close();

    await page.goto(`/client/orders/${order!.publicId}`);
    await expect(page.getByRole("heading", { name: "Website Development" })).toBeVisible();
    await shot(page, "client-order-review");
    await page.getByRole("button", { name: "Approve all" }).click();
    await expect.poll(async () => (await prisma.task.findUnique({ where: { id: task!.id } }))?.status).toBe("completed");
    await shot(page, "client-completed-order");
  } finally {
    const tasks = await prisma.task.findMany({ where: { clientId: client.id } });
    for (const row of tasks) {
      await prisma.taskComment.deleteMany({ where: { taskId: row.id } });
      await prisma.taskStatusHistory.deleteMany({ where: { taskId: row.id } });
      await prisma.taskAssignmentHistory.deleteMany({ where: { taskId: row.id } });
      await prisma.attachment.deleteMany({ where: { taskId: row.id } });
      await prisma.inAppNotification.deleteMany({ where: { relatedPublicId: row.publicId } });
    }
    await prisma.deliverable.deleteMany({ where: { order: { clientId: client.id } } });
    await prisma.task.deleteMany({ where: { clientId: client.id } });
    await prisma.order.deleteMany({ where: { clientId: client.id } });
    await prisma.subscription.deleteMany({ where: { id: subscription.id } });
    await prisma.clientProfile.delete({ where: { id: client.id } });
    await prisma.employeeProfile.delete({ where: { id: producer.id } });
    await prisma.inAppNotification.deleteMany({ where: { recipientId: { in: [clientUser.id, producerUser.id] } } });
    await prisma.taskComment.deleteMany({ where: { authorId: { in: [clientUser.id, producerUser.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [clientUser.id, producerUser.id] } } });
    await prisma.$disconnect();
    try { fs.rmSync(upload, { force: true }); } catch { /* Windows may keep the upload handle briefly. */ }
  }
});
