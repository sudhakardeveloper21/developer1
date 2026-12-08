import { test, expect } from "@playwright/test";

test("storefront loads", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Premium AI brand creative/i })).toBeVisible();
});

test("login page loads", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /Continue with email/i })).toBeVisible();
});