import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRoleSession } from "./admin-session";

const password = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";
const base = process.env.APP_URL || "http://127.0.0.1:3000";

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(admin|employee|client)/);
}

async function openAsSuperAdmin(page: import("@playwright/test").Page) {
  const session = await createRoleSession("180030633cse@gmail.com");
  await page.context().addCookies([{ name: "cc.sid", value: session.cookie, url: base }]);
}

test("super admin can open every admin screen", async ({ page }) => {
  await openAsSuperAdmin(page);
  const screens: Array<[string, string | RegExp]> = [
    ["/admin", "Executive Dashboard"],
    ["/admin/subscription-requests", "Subscription Requests"],
    ["/admin/leads", "Leads"],
    ["/admin/clients", "Clients"],
    ["/admin/employees", "Employees"],
    ["/admin/administrators", "Administrators"],
    ["/admin/orders", "Orders"],
    ["/admin/tasks", "Tasks"],
    ["/admin/production", "Production"],
    ["/admin/approvals", "Approvals"],
    ["/admin/deliverables", "Deliverables"],
    ["/admin/services", "Services"],
    ["/admin/packages", "Packages"],
    ["/admin/subscriptions", "Subscriptions"],
    ["/admin/payments", /payment/i],
    ["/admin/contracts", "Contracts"],
    ["/admin/reports", "Reports"],
    ["/admin/notifications", "Notifications"],
    ["/admin/activity", "Activity Logs"],
    ["/admin/settings", "Settings"],
    ["/admin/profile", /profile/i],
  ];
  for (const [route, heading] of screens) {
    await page.goto(route);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  }
});

test("all seven roles can sign in to the correct workspace", async ({ page }) => {
  await openAsSuperAdmin(page);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Executive Dashboard" })).toBeVisible();

  const roles: Array<[string, RegExp, string]> = [
    ["studio@demo.contentclub.example", /\/employee/, "My Dashboard"],
    ["sales@demo.contentclub.example", /\/employee/, "My Dashboard"],
    ["account@demo.contentclub.example", /\/employee/, "My Dashboard"],
    ["producer@demo.contentclub.example", /\/employee/, "My Dashboard"],
    ["qa@demo.contentclub.example", /\/employee/, "My Dashboard"],
    ["coastal@demo.contentclub.example", /\/client/, "Current package"],
  ];
  for (const [email, url, marker] of roles) {
    await login(page, email);
    await expect(page).toHaveURL(url);
    await expect(page.getByText(marker).first()).toBeVisible();
  }
});

test("client notifications, settings and approvals are functional", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark all read" })).toBeVisible();
  await page.goto("/client/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit business details" })).toBeVisible();
  await page.goto("/client/approvals");
  await expect(page.getByRole("heading", { name: "Approvals", exact: true })).toBeVisible();
});

test("demo studio manager can open isolated CRM screens", async ({ page }) => {
  await login(page, "studio@demo.contentclub.example");
  for (const [route, heading] of [
    ["/employee/subscription-requests", "Subscription Requests"],
    ["/employee/leads", "Leads"],
    ["/employee/clients", "Clients"],
    ["/employee/employees", "Employees"],
    ["/employee/packages", "Packages"],
    ["/employee/payments", /payment/i],
    ["/employee/contracts", "Contracts"],
    ["/employee/reports", "Reports"],
    ["/employee/notifications", "Notifications"],
    ["/employee/settings", "Settings"],
  ] as Array<[string, string | RegExp]>) {
    await page.goto(route);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  }
});

test("admin lists support search", async ({ page }) => {
  await openAsSuperAdmin(page);
  await page.goto("/admin/clients");
  await page.getByPlaceholder("Search").fill("zzz-no-match");
  await expect(page.getByText("No clients found")).toBeVisible();
});

test("producer dashboard charts use assigned work", async ({ page }) => {
  await login(page, "producer@demo.contentclub.example");
  await expect(page.getByText("Assigned tasks", { exact: true })).toBeVisible();
  await expect(page.getByRole("table", { name: "Production stage distribution data summary" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Task status distribution data summary" })).toBeVisible();
});
