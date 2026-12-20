import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
if (process.env.DB_PASSWORD?.startsWith('"') && process.env.DB_PASSWORD.endsWith('"')) {
  process.env.DB_PASSWORD = process.env.DB_PASSWORD.slice(1, -1);
}

const PLACEHOLDERS = new Set(["", "password", "changeme", "placeholder", "replace-me", "mysql", "content_club_password"]);

export function databaseUrl(): string {
  const user = encodeURIComponent(process.env.DB_USER || "");
  const password = encodeURIComponent(process.env.DB_PASSWORD || "");
  const host = process.env.DB_HOST || "127.0.0.1";
  const port = process.env.DB_PORT || "3306";
  const name = process.env.DB_NAME || "";
  if (user && password && name) {
    return `mysql://${user}:${password}@${host}:${port}/${name}?allowPublicKeyRetrieval=true`;
  }
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return `mysql://${user}:${password}@${host}:${port}/${name}?allowPublicKeyRetrieval=true`;
}

export function assertRuntimeSecrets(): void {
  const password = process.env.DB_PASSWORD || "";
  if (PLACEHOLDERS.has(password.trim().toLowerCase()) || password.trim().length < 12) {
    throw new Error("Set a real DB_PASSWORD in .env before starting the server. The placeholder MySQL password is not accepted.");
  }
  if ((process.env.DB_USER || "").toLowerCase() === "root") {
    throw new Error("Do not use the MySQL root account for application runtime.");
  }
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }
  const url = databaseUrl();
  process.env.DATABASE_URL = url.includes("connection_limit=")
    ? url
    : `${url}${url.includes("?") ? "&" : "?"}connection_limit=5&pool_timeout=20`;
}

function resolveAppUrl() {
  const raw = (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
  if (/^https?:\/\//i.test(raw)) return raw;
  const production = (process.env.NODE_ENV || "") === "production" || process.env.COOKIE_SECURE === "true";
  return `${production ? "https" : "http"}://${raw}`;
}

const appUrl = resolveAppUrl();

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 3000),
  appUrl,
  storefrontOrganizationName: process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus",
  demoOrganizationName: process.env.DEMO_ORGANIZATION_NAME || "Content Club Demo",
  uploadDir: process.env.UPLOAD_DIR || "storage/private",
  publicUploadDir: process.env.PUBLIC_UPLOAD_DIR || "storage/public",
  cookieSecure: appUrl.startsWith("https://") || process.env.COOKIE_SECURE === "true",
};
