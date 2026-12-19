import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

dotenv.config({ quiet: true });

const base = process.env.APP_URL || "http://127.0.0.1:3000";
const outDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "ui-qa", "profile");
fs.mkdirSync(outDir, { recursive: true });
const demoPassword = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function login(page, email, password) {
  await page.goto(`${base}/login`);
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(admin|employee|client)/);
}

async function shot(page, name, viewport, fullPage = true) {
  await page.setViewportSize(viewport);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage });
}

const browser = await chromium.launch();
{
  const page = await browser.newPage();
  await login(page, "coastal@demo.contentclub.example", demoPassword);
  await page.goto(`${base}/client`);
  await shot(page, "normal-dashboard-greeting-desktop", desktop, false);
  await page.goto(`${base}/client/profile`);
  await shot(page, "profile-settings-desktop", desktop);
  await shot(page, "profile-settings-mobile", mobile);
  await page.setViewportSize(desktop);
  const png = path.join(outDir, "preview-source.png");
  fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  await page.locator('input[type="file"]').setInputFiles(png);
  await page.getByAltText("Selected profile preview").waitFor();
  await shot(page, "profile-picture-preview-save-desktop", desktop, false);
  await page.getByLabel("Day").click();
  await shot(page, "dob-date-picker-desktop", desktop, false);
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.close();
}

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true,
});
const email = `qa-birthday-${Date.now()}@example.com`;
const password = `Qa${Date.now()}Birthday`;
const userId = crypto.randomUUID();
const clientId = crypto.randomUUID();
const [orgs] = await connection.query("SELECT id FROM organizations WHERE name = ? LIMIT 1", [process.env.DEMO_ORGANIZATION_NAME || "Content Club Demo"]);
const organizationId = orgs[0].id;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const hash = await bcrypt.hash(password, 10);
await connection.query(
  "INSERT INTO users (id, email, password_hash, first_name, last_name, phone, date_of_birth, role, account_status, email_verified, is_active, created_at, updated_at) VALUES (?, ?, ?, 'Asha', 'Birthday', '', ?, 'CLIENT', 'ACTIVE', 1, 1, NOW(), NOW())",
  [userId, email, hash, today],
);
await connection.query(
  "INSERT INTO client_profiles (id, user_id, organization_id, public_id, company_name, industry, website, whatsapp, address, billing_address, city, state, postal_code, country, gst_number, notes) VALUES (?, ?, ?, ?, 'QA Birthday Co', '', '', '', '', '', '', '', '', 'India', '', '')",
  [clientId, userId, organizationId, `QA-CLT-${Date.now()}`],
);
{
  const page = await browser.newPage();
  await login(page, email, password);
  await page.goto(`${base}/client`);
  await page.getByText(/Happy Birthday/).waitFor();
  await shot(page, "birthday-dashboard-greeting-desktop", desktop, false);
  await page.close();
}
await connection.query("DELETE FROM client_profiles WHERE id = ?", [clientId]);
await connection.query("DELETE FROM users WHERE id = ?", [userId]);
await connection.end();
await browser.close();
console.log(outDir);
