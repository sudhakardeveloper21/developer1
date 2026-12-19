import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const password = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(admin|employee|client)/);
}

test("client create actions stay closed until the popup is opened", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/tasks");
  await expect(page.getByRole("heading", { name: "My Tasks" })).toBeVisible();
  await expect(page.getByLabel("Task title")).toHaveCount(0);
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByRole("dialog", { name: "Add task" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Add task" })).toHaveCount(0);
});

test("password change confirmation shows the masked registered email", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/profile");
  await page.getByRole("button", { name: "Change Password" }).click();
  await expect(page.getByRole("dialog", { name: "Change password" })).toBeVisible();
  await expect(page.getByText(/Registered email:/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Password Change Link" })).toBeVisible();
});

test("popup forms remain usable on a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/orders");
  await page.getByRole("button", { name: "Add Order" }).click();
  await expect(page.getByRole("dialog", { name: "Add order" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit order request" })).toBeVisible();
});
