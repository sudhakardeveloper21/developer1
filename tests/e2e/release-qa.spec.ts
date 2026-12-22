import { expect, test } from "@playwright/test";
import { createRoleSession } from "./admin-session";
import { readDemoPassword } from "../demoCredentials";

const password = readDemoPassword();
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
    ["/admin", "Today's queue"],
    ["/admin/requests", "Requests"],
    ["/admin/clients", "Clients"],
    ["/admin/team", "Team"],
    ["/admin/administrators", "Administrators"],
    ["/admin/orders", "Orders"],
    ["/admin/packages", "Packages"],
    ["/admin/payments", /payment/i],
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
  await expect(page.getByRole("heading", { name: "Today's queue" })).toBeVisible();

  const roles: Array<[string, RegExp, string]> = [
    ["studio@demo.contentclub.example", /\/employee/, "My work"],
    ["sales@demo.contentclub.example", /\/employee/, "My work"],
    ["account@demo.contentclub.example", /\/employee/, "My work"],
    ["producer@demo.contentclub.example", /\/employee/, "My work"],
    ["qa@demo.contentclub.example", /\/employee/, "My work"],
    ["coastal@demo.contentclub.example", /\/client/, "Here's what needs you today."],
  ];
  for (const [email, url, marker] of roles) {
    await login(page, email);
    await expect(page).toHaveURL(url);
    await expect(page.getByText(marker).first()).toBeVisible();
  }
});

test("client help and invoices are functional", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/help");
  await expect(page.getByRole("heading", { name: "Help" })).toBeVisible();
  await page.goto("/client/invoices");
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible();
});

test("team members cannot open CRM screens", async ({ page }) => {
  await login(page, "studio@demo.contentclub.example");
  for (const route of ["/employee/clients", "/employee/packages", "/employee/payments", "/employee/employees"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/employee$/);
  }
});

test("admin lists support search", async ({ page }) => {
  await openAsSuperAdmin(page);
  await page.goto("/admin/clients");
  await page.getByPlaceholder("Search").fill("zzz-no-match");
  await expect(page.getByText("No clients found")).toBeVisible();
});

test("producer dashboard shows assigned work", async ({ page }) => {
  await login(page, "producer@demo.contentclub.example");
  await expect(page.getByRole("heading", { name: "My work" })).toBeVisible();
  await expect(page.getByText("Assigned orders")).toBeVisible();
});
