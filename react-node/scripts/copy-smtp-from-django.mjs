import fs from "node:fs";
import path from "node:path";

function parseEnv(file) {
  const values = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const index = line.indexOf("=");
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const django = parseEnv(path.resolve(process.cwd(), "..", ".env"));
const target = path.resolve(process.cwd(), ".env");
let current = fs.readFileSync(target, "utf8");
const mapping = {
  SMTP_HOST: django.EMAIL_HOST || "smtp.gmail.com",
  SMTP_PORT: django.EMAIL_PORT || "587",
  SMTP_USER: django.EMAIL_HOST_USER || "",
  SMTP_PASSWORD: django.EMAIL_HOST_PASSWORD || "",
  SMTP_FROM: django.DEFAULT_FROM_EMAIL || django.EMAIL_HOST_USER || "",
};
for (const [key, value] of Object.entries(mapping)) {
  if (!value) continue;
  const quoted = `${key}="${String(value).replace(/"/g, '\\"')}"`;
  if (new RegExp(`^${key}=`, "m").test(current)) current = current.replace(new RegExp(`^${key}=.*$`, "m"), quoted);
  else current = `${current.replace(/\s*$/, "")}\n${quoted}\n`;
}
fs.writeFileSync(target, current);
console.log(JSON.stringify({
  smtpHostSet: Boolean(mapping.SMTP_HOST),
  smtpUserSet: Boolean(mapping.SMTP_USER),
  smtpPasswordSet: Boolean(mapping.SMTP_PASSWORD),
  smtpFromSet: Boolean(mapping.SMTP_FROM),
}));
