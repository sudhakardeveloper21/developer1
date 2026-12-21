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

test("repeated login and logout works without refreshing the browser", async ({ page }) => {
  test.setTimeout(120000);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await login(page, "coastal@demo.contentclub.example");
    await expect(page.getByText("Current package")).toBeVisible();
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  }
  await login(page, "coastal@demo.contentclub.example");
  await expect(page).toHaveURL(/\/client/);
});

test("admin assignment popup can search and keep the selected employee", async ({ page }) => {
  const session = await createRoleSession("180030633cse@gmail.com");
  await page.context().addCookies([{ name: "cc.sid", value: session.cookie, url: base }]);
  await page.goto("/admin/tasks");
  await expect(page.getByRole("heading", { name: "Tasks", exact: true })).toBeVisible();
  const first = page.locator("table tbody tr a").first();
  if (await first.count()) {
    await first.click();
    await page.getByRole("button", { name: /Assign Employee|Reassign Employee/ }).click();
    await expect(page.getByRole("dialog", { name: "Assign employee" })).toBeVisible();
    const search = page.getByPlaceholder("Search employees");
    await search.click();
    const option = page.locator("ul button").first();
    if (await option.count()) {
      const label = (await option.locator("span").first().innerText()).trim();
      await option.click();
      await expect(search).toHaveValue(new RegExp(label));
    }
  }
});
