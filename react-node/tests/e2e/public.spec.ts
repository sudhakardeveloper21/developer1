import { expect, test } from "@playwright/test";

test("login page is reachable from the public site", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
});

test("forgot password page asks for an email address", async ({ page }) => {
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "Forgot password" })).toBeVisible();
  await expect(page.getByPlaceholder("Email")).toBeVisible();
});
