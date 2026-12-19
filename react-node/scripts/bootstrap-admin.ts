/**
 * Create the storefront organization and first Super Admin after db:push.
 * Requires a real react-node/.env. Does not print the password.
 */
import dotenv from "dotenv";
import path from "node:path";
import { prisma } from "../server/src/db.js";
import { assertRuntimeSecrets, databaseUrl } from "../server/src/config/env.js";
import { hashPassword } from "../server/src/auth/passwords.js";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
assertRuntimeSecrets();
process.env.DATABASE_URL = databaseUrl();

async function main() {
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || "";
  if (!email || password.length < 8) {
    throw new Error("Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in the private environment before bootstrapping.");
  }
  const organization = await prisma.organization.upsert({
    where: { name: process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus" },
    update: {},
    create: { name: process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus" },
  });
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("Bootstrap admin already exists.");
    return;
  }
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      firstName: "Content",
      lastName: "Club",
      role: "SUPER_ADMIN",
      accountStatus: "ACTIVE",
      emailVerified: true,
      isActive: true,
    },
  });
  await prisma.administratorProfile.create({
    data: { userId: user.id, organizationId: organization.id, administratorRole: "SUPER_ADMIN", notes: "" },
  });
  console.log(`Bootstrap admin created for ${organization.name}.`);
}

main().finally(() => prisma.$disconnect());
