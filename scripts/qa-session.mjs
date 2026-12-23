import crypto from "node:crypto";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { createRequire } from "node:module";
const signature = createRequire(import.meta.url)("cookie-signature");

dotenv.config({ quiet: true });

export async function createRoleSession(email) {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true,
  });
  const [users] = await connection.query("SELECT id, role FROM users WHERE email = ? LIMIT 1", [email]);
  const user = users[0];
  if (!user) {
    await connection.end();
    throw new Error("Account not found.");
  }
  const sid = crypto.randomBytes(24).toString("hex");
  const csrfToken = crypto.randomBytes(24).toString("hex");
  const data = JSON.stringify({
    cookie: { originalMaxAge: 1209600000, expires: new Date(Date.now() + 1209600000).toISOString(), httpOnly: true, path: "/", sameSite: "lax" },
    userId: user.id,
    csrfToken,
    mfaVerified: true,
    authenticatedAt: Date.now(),
    lastSeenAt: Date.now(),
  });
  await connection.query(
    "INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?)",
    [sid, data, new Date(Date.now() + 1209600000)],
  );
  await connection.end();
  const signed = `s:${signature.sign(sid, process.env.SESSION_SECRET)}`;
  return { cookie: `cc.sid=${encodeURIComponent(signed)}`, csrfToken, role: user.role };
}
