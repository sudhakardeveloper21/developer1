import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { verifyPassword } from "../server/src/auth/passwords.ts";
import { assertRuntimeSecrets, databaseUrl } from "../server/src/config/env.ts";

dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });
assertRuntimeSecrets();
process.env.DATABASE_URL = databaseUrl();

const creds = fs.readFileSync(path.resolve(process.cwd(), "..", "demo_credentials.local"), "utf8");
const password = (creds.match(/^password=(.*)$/m) || [])[1] || "";
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({ select: { email: true, role: true, passwordHash: true, accountStatus: true, isActive: true } });
  const results = [];
  for (const user of users) {
    const matches = password ? await verifyPassword(password, user.passwordHash) : false;
    results.push({ email: user.email, role: user.role, status: user.accountStatus, active: user.isActive, demoPasswordMatches: matches, hashKind: user.passwordHash.startsWith("pbkdf2_") ? "django" : user.passwordHash.startsWith("$2") ? "bcrypt" : "other" });
  }
  console.log(JSON.stringify(results, null, 2));
}

main().finally(() => prisma.$disconnect());
