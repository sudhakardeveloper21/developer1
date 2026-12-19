import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createRoleSession } from "./qa-session.mjs";

const phase = process.argv[2] || "luxury";
const base = process.env.APP_URL || "http://127.0.0.1:3000";
const outDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "ui-qa", phase);
fs.mkdirSync(outDir, { recursive: true });
const demoPassword = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";

async function login(page, email) {
  await page.goto(`${base}/login`);
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(demoPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(admin|employee|client)/);
}

async function shot(page, name, viewport, fullPage = true) {
  await page.setViewportSize(viewport);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage });
}

const browser = await chromium.launch();
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

{
  const page = await browser.newPage();
  await page.goto(`${base}/`);
  await page.getByRole("heading", { name: "Brand shoots, creatives and AI agents at a fixed price." }).waitFor();
  await page.getByRole("button", { name: /Start with / }).waitFor({ timeout: 15000 }).catch(() => undefined);
  await shot(page, "public-home-desktop", desktop);
  await shot(page, "public-home-mobile", mobile);
  await page.setViewportSize(desktop);
  const start = page.getByRole("button", { name: /Start with / });
  if (await start.count()) {
    await start.click();
    await shot(page, "enquiry-modal-desktop", desktop, false);
    await shot(page, "enquiry-modal-mobile", mobile, false);
  }
  await page.goto(`${base}/login`);
  await shot(page, "login-desktop", desktop);
  await shot(page, "login-mobile", mobile);
  await page.close();
}

async function asAdmin(route, name) {
  const page = await browser.newPage();
  const session = await createRoleSession("180030633cse@gmail.com");
  const value = decodeURIComponent(session.cookie.replace(/^cc\.sid=/, ""));
  await page.context().addCookies([{ name: "cc.sid", value, url: base }]);
  await page.goto(`${base}${route}`);
  await shot(page, `${name}-desktop`, desktop);
  await shot(page, `${name}-mobile`, mobile);
  await page.close();
}

await asAdmin("/admin", "super-admin-dashboard");
await asAdmin("/admin/packages", "package-management");
await asAdmin("/admin/payments", "payment-management");
await asAdmin("/admin/deliverables", "deliverables");
await asAdmin("/admin/contracts", "contracts");
await asAdmin("/admin/reports", "reports");
await asAdmin("/admin/settings", "settings");
await asAdmin("/admin/clients", "client-list");
await asAdmin("/admin/profile", "account-settings");

const roles = [
  ["studio@demo.contentclub.example", "/employee", "studio-manager-dashboard"],
  ["sales@demo.contentclub.example", "/employee", "sales-executive-dashboard"],
  ["account@demo.contentclub.example", "/employee", "account-manager-dashboard"],
  ["producer@demo.contentclub.example", "/employee", "producer-dashboard"],
  ["qa@demo.contentclub.example", "/employee", "quality-analyst-dashboard"],
  ["coastal@demo.contentclub.example", "/client", "client-dashboard"],
];
for (const [email, route, name] of roles) {
  const page = await browser.newPage();
  await login(page, email);
  await page.goto(`${base}${route}`);
  await shot(page, `${name}-desktop`, desktop);
  await shot(page, `${name}-mobile`, mobile);
  await page.close();
}

{
  const page = await browser.newPage();
  await login(page, "coastal@demo.contentclub.example");
  await page.goto(`${base}/client/tasks`);
  const first = page.locator("a[href*='/client/tasks/']").first();
  await first.waitFor({ timeout: 15000 });
  await first.click();
  await shot(page, "task-detail-desktop", desktop);
  await shot(page, "task-detail-mobile", mobile);
  await page.goto(`${base}/client/orders`);
  const order = page.locator("a[href*='/client/orders/']").first();
  await order.waitFor({ timeout: 15000 });
  await order.click();
  await shot(page, "order-detail-desktop", desktop);
  await shot(page, "order-detail-mobile", mobile);
  await page.goto(`${base}/client`);
  await shot(page, "client-package-card-desktop", desktop, false);
  await page.goto(`${base}/client/tasks`);
  await page.getByRole("button", { name: "Add Task" }).click();
  await shot(page, "popup-form-desktop", desktop, false);
  await shot(page, "popup-form-mobile", mobile, false);
  await page.goto(`${base}/client/profile`);
  await page.getByRole("button", { name: "Change Password" }).click();
  await shot(page, "password-change-popup-desktop", desktop, false);
  await page.close();
}

{
  const page = await browser.newPage();
  await page.goto(`${base}/password-change/invalid-token-value-for-screenshot`);
  await shot(page, "password-change-page-desktop", desktop);
  await shot(page, "password-change-page-mobile", mobile);
  await page.close();
}

{
  const page = await browser.newPage();
  const session = await createRoleSession("180030633cse@gmail.com");
  const value = decodeURIComponent(session.cookie.replace(/^cc\.sid=/, ""));
  await page.context().addCookies([{ name: "cc.sid", value, url: base }]);
  await page.goto(`${base}/admin/clients`);
  const client = page.locator("a[href*='/admin/clients/']").first();
  await client.waitFor({ timeout: 15000 });
  await client.click();
  await shot(page, "client-detail-desktop", desktop);
  await shot(page, "client-detail-mobile", mobile);
  await page.close();
}

await browser.close();
console.log(JSON.stringify({ ok: true, outDir, files: fs.readdirSync(outDir).length }));
