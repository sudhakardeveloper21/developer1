import { spawnSync } from "node:child_process";
import fs from "node:fs";
import dotenv from "dotenv";

dotenv.config({ quiet: true });
const source = process.argv[2];
if (!source || !fs.existsSync(source)) {
  console.error("Usage: node scripts/restore-mysql.mjs <backup.sql>");
  process.exit(1);
}
function mysqlTool(name) {
  const fromPath = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" });
  if (fromPath.status === 0) return name;
  const candidates = [
    `C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\${name}.exe`,
    `C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\${name}.exe`,
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || name;
}

const restore = spawnSync(mysqlTool("mysql"), [
  `--host=${process.env.DB_HOST || "127.0.0.1"}`,
  `--port=${process.env.DB_PORT || "3306"}`,
  `--user=${process.env.DB_USER || ""}`,
  process.env.DB_NAME || "",
], {
  input: fs.readFileSync(source),
  env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || "" },
});
if (restore.status !== 0) {
  console.error(restore.stderr?.toString() || "mysql restore failed.");
  process.exit(restore.status || 1);
}
console.log(JSON.stringify({ ok: true }));
