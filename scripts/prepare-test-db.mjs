import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config({ quiet: true });

const testDb = process.env.TEST_DB_NAME || "content_club_test";
const liveDb = process.env.DB_NAME || "";
if (!testDb || testDb === liveDb) {
  console.error("TEST_DB_NAME must be set and must differ from DB_NAME.");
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

const admin = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  multipleStatements: true,
  allowPublicKeyRetrieval: true,
});

try {
  await admin.query(`CREATE DATABASE IF NOT EXISTS \`${testDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : "Could not create the test database." }));
  await admin.end();
  process.exit(1);
}
await admin.end();

const dumpDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "mysql");
const dumps = fs.existsSync(dumpDir)
  ? fs.readdirSync(dumpDir).filter((name) => name.endsWith(".sql")).map((name) => path.join(dumpDir, name)).sort()
  : [];
const latest = dumps.at(-1);
if (!latest) {
  console.error("No MySQL dump found to seed the test database.");
  process.exit(1);
}

const reset = spawnSync(mysqlTool("mysql"), [
  `--host=${process.env.DB_HOST || "127.0.0.1"}`,
  `--port=${process.env.DB_PORT || "3306"}`,
  `--user=${process.env.DB_USER || ""}`,
  "-e",
  `DROP DATABASE IF EXISTS \`${testDb}\`; CREATE DATABASE \`${testDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`,
], {
  encoding: "utf8",
  env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || "" },
});
if (reset.status !== 0) {
  console.error(reset.stderr || "Could not reset the test database.");
  process.exit(reset.status || 1);
}

const imported = spawnSync(mysqlTool("mysql"), [
  `--host=${process.env.DB_HOST || "127.0.0.1"}`,
  `--port=${process.env.DB_PORT || "3306"}`,
  `--user=${process.env.DB_USER || ""}`,
  testDb,
], {
  encoding: "utf8",
  input: fs.readFileSync(latest, "utf8"),
  env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || "" },
  maxBuffer: 50 * 1024 * 1024,
});
if (imported.status !== 0) {
  console.error(imported.stderr || "Could not import the dump into the test database.");
  process.exit(imported.status || 1);
}

console.log(JSON.stringify({ ok: true, database: testDb, sourceDump: path.basename(latest) }));
