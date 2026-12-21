import { expect, test } from "@playwright/test";
import { createRoleSession } from "./admin-session";

const base = process.env.APP_URL || "http://127.0.0.1:3000";

async function openAsStudio(page: import("@playwright/test").Page) {
  const session = await createRoleSession("studio@demo.contentclub.example");
  await page.context().addCookies([{ name: "cc.sid", value: session.cookie, url: base }]);
}

test("studio manager can open department and job role management", async ({ page }) => {
  await openAsStudio(page);
  await page.goto("/employee/departments");
  await expect(page.getByRole("heading", { name: "Departments" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Department" })).toBeVisible();
  await page.goto("/employee/job-roles");
  await expect(page.getByRole("heading", { name: "Job Roles" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Job Role" })).toBeVisible();
  await page.goto("/employee/employees");
  await expect(page.getByRole("heading", { name: "Employees" })).toBeVisible();
  await page.getByRole("button", { name: "Add Employee" }).click();
  await expect(page.locator('select[name="departmentId"]')).toBeVisible();
  await expect(page.locator('select[name="jobRoleId"]')).toBeVisible();
});
