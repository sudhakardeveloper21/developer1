import { expect, test } from "@playwright/test";
import { createRoleSession } from "./admin-session";

const base = process.env.APP_URL || "http://127.0.0.1:3000";

test("admin can open department and job role management under Team", async ({ page }) => {
  const session = await createRoleSession("180030633cse@gmail.com");
  await page.context().addCookies([{ name: "cc.sid", value: session.cookie, url: base }]);
  await page.goto("/admin/team");
  await expect(page.getByRole("heading", { name: "Team" })).toBeVisible();
  await page.goto("/admin/departments");
  await expect(page.getByRole("heading", { name: "Departments", exact: true })).toBeVisible();
  await page.goto("/admin/job-roles");
  await expect(page.getByRole("heading", { name: "Job Roles", exact: true })).toBeVisible();
});
