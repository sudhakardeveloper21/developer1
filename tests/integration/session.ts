import crypto from "node:crypto";
import mysql from "mysql2/promise";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const signature = require("cookie-signature") as { sign: (value: string, secret: string) => string };

export async function createRoleSession(email: string) {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true,
  });
  const [users] = await connection.query("SELECT id, role FROM users WHERE email = ? LIMIT 1", [email]);
  const user = (users as Array<{ id: string; role: string }>)[0];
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
  return { cookie: `cc.sid=s:${signature.sign(sid, process.env.SESSION_SECRET || "")}`, csrfToken, role: user.role };
}
