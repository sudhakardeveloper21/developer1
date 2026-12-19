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

test("studio manager can open employee dashboard and CRM lists", async ({ page }) => {
  await login(page, "studio@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await expect(page.getByRole("heading", { name: "My Dashboard" })).toBeVisible();
  await page.goto("/employee/clients");
  await expect(page.getByRole("heading", { name: "Clients" }).first()).toBeVisible();
  await page.goto("/employee/orders");
  await expect(page.getByRole("heading", { name: "Assigned Orders" })).toBeVisible();
  await page.goto("/employee/payments");
  await expect(page.getByRole("heading", { name: "Payments" })).toBeVisible();
});

test("sales executive, account manager and quality analyst can sign in", async ({ page }) => {
  await login(page, "sales@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await login(page, "account@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await login(page, "qa@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
});

test("producer stays in the employee workspace", async ({ page }) => {
  await login(page, "producer@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await expect(page.getByRole("heading", { name: "My Dashboard" })).toBeVisible();
  await page.goto("/employee/tasks");
  await expect(page.getByRole("heading", { name: "My Tasks" })).toBeVisible();
});

test("client can open portal orders, payments, contracts and reports", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await expect(page).toHaveURL(/\/client/);
  await expect(page.getByText("Current package")).toBeVisible();
  await page.goto("/client/orders");
  await expect(page.getByRole("heading", { name: "My Orders" })).toBeVisible();
  await page.goto("/client/payments");
  await expect(page.getByRole("heading", { name: /payments/i })).toBeVisible();
  await page.goto("/client/contracts");
  await expect(page.getByRole("heading", { name: "Contracts" })).toBeVisible();
  await page.goto("/client/reports");
  await expect(page.getByRole("heading", { name: /report/i })).toBeVisible();
});

test("client cannot open another workspace", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/client/);
});
