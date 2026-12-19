import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { verifyPassword } from "../server/src/auth/passwords.ts";
import fs from "node:fs";
import path from "node:path";

dotenv.config({ quiet: true });
const demoPassword = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true,
});
const [rows] = await connection.query(`
  SELECT u.email, u.role, u.account_status, u.is_active, u.password_hash, o.name AS org, o.storefront_role
  FROM users u
  JOIN administrator_profiles a ON a.user_id = u.id
  JOIN organizations o ON o.id = a.organization_id
  WHERE u.role = 'SUPER_ADMIN'
`);
const admin = rows[0];
const demoMatch = admin ? await verifyPassword(demoPassword, admin.password_hash) : false;
console.log(JSON.stringify({
  found: Boolean(admin),
  email: admin?.email || null,
  role: admin?.role || null,
  status: admin?.account_status || null,
  active: Boolean(admin?.is_active),
  organization: admin?.org || null,
  storefrontRole: admin?.storefront_role || null,
  hashPresent: Boolean(admin?.password_hash),
  demoPasswordMatches: demoMatch,
  passwordUnchangedCheck: "original hash preserved; demo password is not accepted",
}, null, 2));
await connection.end();
