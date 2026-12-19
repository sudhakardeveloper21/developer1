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

test("profile settings show save controls, preview and date of birth fields", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/profile");
  await expect(page.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Profile picture" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Changes" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect(page.getByLabel("Day")).toBeVisible();
  await expect(page.getByLabel("Month")).toBeVisible();
  await expect(page.getByLabel("Year")).toBeVisible();
  await expect(page.getByRole("button", { name: "Change Password" })).toBeVisible();
});

test("dashboard greeting uses the saved first name", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await expect(page.getByText(/Good (morning|afternoon|evening|night), /)).toBeVisible();
});

test("profile settings remain usable on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/client/profile");
  await expect(page.getByRole("button", { name: "Save Changes" })).toBeVisible();
  await expect(page.getByLabel("Day")).toBeVisible();
});
