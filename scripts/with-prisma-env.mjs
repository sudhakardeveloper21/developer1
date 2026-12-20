import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });

const user = encodeURIComponent(process.env.DB_USER || "");
const password = encodeURIComponent(process.env.DB_PASSWORD || "");
const host = process.env.DB_HOST || "127.0.0.1";
const port = process.env.DB_PORT || "3306";
const name = process.env.DB_NAME || "";
if (process.env.DB_USER && process.env.DB_PASSWORD && process.env.DB_NAME) {
  process.env.DATABASE_URL = `mysql://${user}:${password}@${host}:${port}/${name}?allowPublicKeyRetrieval=true&connection_limit=5&pool_timeout=20`;
} else if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "mysql://prisma:prisma@127.0.0.1:3306/prisma";
}

const prismaCli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "node_modules", "prisma", "build", "index.js");
const child = spawn(process.execPath, [prismaCli, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});
child.on("exit", (code) => process.exit(code ?? 1));
