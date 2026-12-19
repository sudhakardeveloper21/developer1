import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const dir = path.join("prisma", "migrations", "20261219153000_init");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join("prisma", "migrations", "migration_lock.toml"), 'provider = "mysql"\n');
const result = spawnSync(process.execPath, ["scripts/with-prisma-env.mjs", "migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script"], {
  encoding: "utf8",
});
if (result.status !== 0) {
  process.stderr.write(result.stderr || result.stdout || "migrate diff failed\n");
  process.exit(result.status || 1);
}
fs.writeFileSync(path.join(dir, "migration.sql"), result.stdout);
console.log(JSON.stringify({ migrationSqlBytes: Buffer.byteLength(result.stdout) }));
