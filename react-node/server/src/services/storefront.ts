import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { fictionalEmail } from "./mail.js";

export async function resolvePublicRequestOrganization(email: string) {
  const demo = fictionalEmail(email);
  const name = demo ? env.demoOrganizationName : env.storefrontOrganizationName;
  const expectedRole = demo ? "demo" : "business";
  if (!name) {
    throw new Error(demo ? "Demo organization is not configured." : "Storefront organization is not configured.");
  }
  const organization = await prisma.organization.findFirst({
    where: { name, status: "active", storefrontRole: expectedRole },
  });
  if (!organization) {
    throw new Error(demo ? "Demo organization is not configured." : "Storefront organization is not configured.");
  }
  return organization;
}
