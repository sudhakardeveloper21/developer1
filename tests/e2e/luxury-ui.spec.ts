import { expect, test } from "@playwright/test";
import { readDemoPassword } from "../demoCredentials";

const password = readDemoPassword();

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(admin|employee|client)/);
}

test("client orders stay grouped and do not offer client-created tasks", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/orders");
  await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Task" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add Order" })).toHaveCount(0);
});

test("password change confirmation shows the masked registered email", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/profile");
  await page.getByRole("button", { name: "Change Password" }).click();
  await expect(page.getByRole("dialog", { name: "Change password" })).toBeVisible();
  await expect(page.getByText(/Registered email:/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Password Change Link" })).toBeVisible();
});

test("client orders remain usable on a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/orders");
  await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible();
});
