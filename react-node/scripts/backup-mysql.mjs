import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ quiet: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const targetDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "mysql");
fs.mkdirSync(targetDir, { recursive: true });
const target = path.join(targetDir, `content_club_db-${stamp}.sql`);
function mysqlTool(name) {
  const fromPath = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" });
  if (fromPath.status === 0) return name;
  const candidates = [
    `C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\${name}.exe`,
    `C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\${name}.exe`,
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || name;
}

const dump = spawnSync(mysqlTool("mysqldump"), [
  `--host=${process.env.DB_HOST || "127.0.0.1"}`,
  `--port=${process.env.DB_PORT || "3306"}`,
  `--user=${process.env.DB_USER || ""}`,
  "--single-transaction",
  "--routines",
  process.env.DB_NAME || "",
], {
  encoding: "utf8",
  env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || "" },
});
if (dump.status !== 0) {
  console.error(dump.stderr || "mysqldump failed. Confirm mysqldump is installed and the application user can export.");
  process.exit(dump.status || 1);
}
fs.writeFileSync(target, dump.stdout);
console.log(JSON.stringify({ ok: true, bytes: Buffer.byteLength(dump.stdout), file: target }));
