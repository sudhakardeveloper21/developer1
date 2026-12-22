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

test("studio manager stays in the team workspace and cannot open CRM pages", async ({ page }) => {
  await login(page, "studio@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await expect(page.getByRole("heading", { name: "My work" })).toBeVisible();
  await page.goto("/employee/clients");
  await expect(page).toHaveURL(/\/employee$/);
  await page.goto("/employee/payments");
  await expect(page).toHaveURL(/\/employee$/);
});

test("sales executive, account manager and quality analyst can sign in", async ({ page }) => {
  await login(page, "sales@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await login(page, "account@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await login(page, "qa@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
});

test("producer stays in the team workspace", async ({ page }) => {
  await login(page, "producer@demo.contentclub.example");
  await expect(page).toHaveURL(/\/employee/);
  await expect(page.getByRole("heading", { name: "My work" })).toBeVisible();
});

test("client can open home, orders, invoices and help", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await expect(page).toHaveURL(/\/client/);
  await expect(page.getByText("Here's what needs you today.")).toBeVisible();
  await page.goto("/client/orders");
  await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible();
  await page.goto("/client/invoices");
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible();
  await page.goto("/client/help");
  await expect(page.getByRole("heading", { name: "Help" })).toBeVisible();
});

test("client cannot open another workspace", async ({ page }) => {
  await login(page, "coastal@demo.contentclub.example");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/client/);
});
