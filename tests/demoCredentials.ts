import fs from "node:fs";
import path from "node:path";

export function demoCredentialsPath(): string {
  const candidates = [
    process.env.DEMO_CREDENTIALS_FILE,
    path.resolve(process.cwd(), "demo_credentials.local"),
    path.resolve(process.cwd(), "..", "demo_credentials.local"),
  ].filter((file): file is string => Boolean(file));
  return candidates.find((file) => fs.existsSync(file)) || candidates[0];
}

export function readDemoPassword(): string {
  const file = demoCredentialsPath();
  if (!fs.existsSync(file)) return "";
  return (fs.readFileSync(file, "utf8").match(/^password=(.*)$/m) || [])[1] || "";
}
