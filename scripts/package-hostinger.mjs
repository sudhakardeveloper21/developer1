import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup");
fs.mkdirSync(outDir, { recursive: true });
const zipPath = path.join(outDir, "content-club-react-node-hostinger.zip");
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

const exclude = [
  "node_modules",
  "dist",
  "client/dist",
  ".env",
  "storage/private",
  "storage/public",
  "demo_credentials.local",
  "playwright-report",
  "test-results",
  "coverage",
  "logs",
];

const staging = path.join(outDir, "hostinger-staging");
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const relative = path.relative(root, path.join(from, entry.name)).replaceAll("\\", "/");
    if (exclude.some((item) => relative === item || relative.startsWith(`${item}/`))) continue;
    if (entry.name === "qa-flow-brief.txt") continue;
    if (entry.name === ".env" || (entry.name.startsWith(".env.") && entry.name !== ".env.example")) continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(source, target);
    else fs.copyFileSync(source, target);
  }
}

copyDir(root, staging);
const packed = spawnSync("powershell", ["-NoProfile", "-Command", `Compress-Archive -Path '${staging}\\*' -DestinationPath '${zipPath}' -Force`], { stdio: "inherit" });
fs.rmSync(staging, { recursive: true, force: true });
if (packed.status !== 0) process.exit(packed.status || 1);
console.log(JSON.stringify({ ok: true, zip: zipPath }));
