import { expect, test } from "@playwright/test";

test("homepage keeps the subscription form hidden until a package is chosen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Brand shoots, creatives and AI agents at a fixed price." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Subscription request" })).toHaveCount(0);
  const choose = page.getByRole("button", { name: /Choose / }).first();
  if (await choose.count()) {
    await choose.click();
    await expect(page.getByRole("heading", { name: "Subscription request" })).toBeVisible();
  }
});
