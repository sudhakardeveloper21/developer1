import { test, expect } from "@playwright/test";

const email = process.env.E2E_LOGIN_EMAIL;
const password = process.env.E2E_LOGIN_PASSWORD;
const hasCreds = Boolean(email && password);

test.describe("auth persistence", () => {
  test.skip(!hasCreds, "Set E2E_LOGIN_EMAIL and E2E_LOGIN_PASSWORD to run");

  test("password login survives 30 CRM navigations", async ({ page }) => {
    test.setTimeout(300_000);

    await page.goto("/login");
    await page.getByRole("button", { name: /^Password$/i }).click();
    await page.locator("#login-email-pw").fill(email!);
    await page.locator("#login-password").fill(password!);
    await page.locator('form[action="/api/auth/sign-in"]').getByRole("button", { name: /sign in/i }).click();

    await page.waitForURL(/\/(crm|portal|auth\/complete)/, { timeout: 60_000 });
    if (page.url().includes("/auth/complete")) {
      await page.waitForURL(/\/(crm|portal)/, { timeout: 30_000 });
    }

    const paths = [
      "/crm",
      "/crm/staff",
      "/crm/clients",
      "/crm/tasks",
      "/crm/orders",
      "/crm/payments",
      "/crm/settings",
    ];

    for (let i = 0; i < 30; i++) {
      const path = paths[i % paths.length]!;
      await page.goto(path);
      await expect(page).not.toHaveURL(/\/login/);
    }

    const whoami = await page.request.get("/api/auth/whoami");
    const body = (await whoami.json()) as { appSession?: boolean; routeGetUser?: boolean };
    expect(body.appSession).toBe(true);
    expect(body.routeGetUser).toBe(true);
  });
});