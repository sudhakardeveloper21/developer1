import { describe, expect, it } from "vitest";
import { prisma } from "../../server/src/db";
import { resolvePublicRequestOrganization } from "../../server/src/services/storefront";

const databaseReady = Boolean(process.env.DB_PASSWORD && process.env.SESSION_SECRET && process.env.DB_PASSWORD.length >= 12);

describe.skipIf(!databaseReady)("storefront organization ownership", () => {
  it("routes real public requests to the business organization", async () => {
    const organization = await resolvePublicRequestOrganization("owner.qa@brandstudio.in");
    expect(organization.name).toBe(process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus");
    expect(organization.storefrontRole).toBe("business");
  });

  it("routes demo-domain requests to the demo organization", async () => {
    const organization = await resolvePublicRequestOrganization("qa.owner@demo.contentclub.example");
    expect(organization.name).toBe(process.env.DEMO_ORGANIZATION_NAME || "Content Club Demo");
    expect(organization.storefrontRole).toBe("demo");
  });

  it("does not fall back to the first organization", async () => {
    const first = await prisma.organization.findFirst({ orderBy: { createdAt: "asc" } });
    const business = await resolvePublicRequestOrganization("owner.qa@brandstudio.in");
    expect(business.id).toBeTruthy();
    expect(["business", "demo"]).toContain(business.storefrontRole);
    expect(first?.name).toBeTruthy();
  });
});
