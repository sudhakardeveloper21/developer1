import { expect, test } from "@playwright/test";

test("homepage keeps the subscription form hidden until a package is chosen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Brand shoots, creatives and AI agents, made in Vizag." })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Enquiry" })).toHaveCount(0);
  const enquire = page.getByRole("button", { name: "Enquire" }).first();
  if (await enquire.count()) {
    await enquire.click();
    await expect(page.getByRole("dialog", { name: "Enquiry" })).toBeVisible();
  }
});
