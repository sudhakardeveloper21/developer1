import fs from "node:fs";
import path from "node:path";

export function demoCredentialsPath() {
  const candidates = [
    process.env.DEMO_CREDENTIALS_FILE,
    path.resolve(process.cwd(), "demo_credentials.local"),
    path.resolve(process.cwd(), "..", "demo_credentials.local"),
  ].filter(Boolean);
  return candidates.find((file) => fs.existsSync(file)) || candidates[0];
}

export function readDemoCredentials() {
  return fs.readFileSync(demoCredentialsPath(), "utf8");
}

export function readDemoPassword() {
  return (readDemoCredentials().match(/^password=(.*)$/m) || [])[1] || "";
}
