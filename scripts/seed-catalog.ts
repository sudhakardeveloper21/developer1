import dotenv from "dotenv";
import path from "node:path";
import { prisma } from "../server/src/db.js";
import { assertRuntimeSecrets, databaseUrl } from "../server/src/config/env.js";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
assertRuntimeSecrets();
process.env.DATABASE_URL = databaseUrl();

async function upsertService(slug: string, name: string, sortOrder: number) {
  return prisma.service.upsert({
    where: { slug },
    update: { name, sortOrder },
    create: { slug, name, sortOrder, publicationStatus: "published", homepageVisible: true, description: "" },
  });
}

async function upsertPackage(serviceId: string, data: {
  slug: string;
  name: string;
  price: number;
  badge?: string;
  description?: string;
  deliverables?: string[];
  turnaroundDays?: number;
  revisionsIncluded?: number;
  isBundle?: boolean;
  enquiryOnly?: boolean;
  compareAtPrice?: number;
  sortOrder: number;
  homepageVisible?: boolean;
}) {
  const pkg = await prisma.package.upsert({
    where: { serviceId_slug: { serviceId, slug: data.slug } },
    update: {
      name: data.name,
      basePrice: data.price,
      badge: data.badge || "",
      description: data.description || "",
      shortDescription: data.description || "",
      publicationStatus: "published",
      homepageVisible: data.homepageVisible ?? true,
      status: "active",
      isBundle: Boolean(data.isBundle),
      enquiryOnly: Boolean(data.enquiryOnly),
      compareAtPrice: data.compareAtPrice,
      turnaroundDays: data.turnaroundDays || 0,
      revisionsIncluded: data.revisionsIncluded || 0,
      sortOrder: data.sortOrder,
    },
    create: {
      serviceId,
      slug: data.slug,
      name: data.name,
      basePrice: data.price,
      badge: data.badge || "",
      description: data.description || "",
      shortDescription: data.description || "",
      publicationStatus: "published",
      homepageVisible: data.homepageVisible ?? true,
      status: "active",
      isBundle: Boolean(data.isBundle),
      enquiryOnly: Boolean(data.enquiryOnly),
      compareAtPrice: data.compareAtPrice,
      turnaroundDays: data.turnaroundDays || 0,
      revisionsIncluded: data.revisionsIncluded || 0,
      sortOrder: data.sortOrder,
      terms: "",
    },
  });
  if (data.deliverables?.length) {
    await prisma.packageDeliverable.deleteMany({ where: { packageId: pkg.id } });
    await prisma.packageDeliverable.createMany({
      data: data.deliverables.map((text, index) => ({ packageId: pkg.id, text, sortOrder: index })),
    });
  }
  return pkg;
}

async function main() {
  const organization = await prisma.organization.upsert({
    where: { name: process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus" },
    update: {},
    create: { name: process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus" },
  });
  const shoots = await upsertService("ai-brand-shoots", "AI Brand Shoots", 0);
  const subs = await upsertService("creative-subscriptions", "Creative Subscriptions", 1);
  const agents = await upsertService("ai-agent-setups", "AI Agent Setups", 2);
  const bundles = await upsertService("bundles", "Bundles", 3);

  await upsertPackage(shoots.id, {
    slug: "spark", name: "Spark", price: 12999, badge: "Most popular", sortOrder: 0,
    description: "15 AI product and lifestyle images, 1 product video (15s, 1080p)",
    deliverables: ["15 AI product and lifestyle images", "One 15-second product video (1080p)", "5 working days", "1 revision round"],
    turnaroundDays: 5, revisionsIncluded: 1,
  });
  await upsertPackage(shoots.id, {
    slug: "signature", name: "Signature", price: 34999, badge: "Best value", sortOrder: 1,
    description: "30 images across 3 scenes, 2 videos (15s), 1 brand film (30s)",
    deliverables: ["30 images across 3 scenes", "Two 15-second videos", "One 30-second brand film", "7 working days", "2 revision rounds"],
    turnaroundDays: 7, revisionsIncluded: 2,
  });
  await upsertPackage(shoots.id, {
    slug: "campaign", name: "Campaign", price: 74999, badge: "For launches", sortOrder: 2,
    description: "80 images, 4 ads with 3 hooks each, 2 brand films, scripts and ad copy",
    deliverables: ["80 images", "4 ads × 3 hooks each", "2 brand films", "Scripts & ad copy", "10 working days", "2 revision rounds"],
    turnaroundDays: 10, revisionsIncluded: 2,
  });
  await upsertPackage(subs.id, { slug: "creative-lite", name: "Creative Lite", price: 0, enquiryOnly: true, sortOrder: 0, description: "Included as 3 months in the Startup Launch bundle." });
  await upsertPackage(subs.id, { slug: "creative-growth", name: "Creative Growth", price: 0, enquiryOnly: true, sortOrder: 1, description: "Included as 3 months in the D2C Growth bundle." });
  await upsertPackage(agents.id, { slug: "ai-marketing-assistant", name: "AI Marketing Assistant", price: 0, enquiryOnly: true, sortOrder: 0, description: "Included in Startup Launch and D2C Growth bundles." });
  await upsertPackage(agents.id, { slug: "ai-lead-sales-agent", name: "AI Lead & Sales Agent", price: 0, enquiryOnly: true, sortOrder: 1, description: "Included in the Manufacturer Lead Starter bundle." });
  await upsertPackage(bundles.id, { slug: "startup-launch", name: "Startup Launch", price: 59999, compareAtPrice: 72995, isBundle: true, sortOrder: 0, description: "Spark shoot + Creative Lite for 3 months + AI Marketing Assistant" });
  await upsertPackage(bundles.id, { slug: "d2c-growth", name: "D2C Growth", price: 114999, compareAtPrice: 139995, isBundle: true, sortOrder: 1, description: "Signature shoot + Creative Growth for 3 months + AI Marketing Assistant" });
  await upsertPackage(bundles.id, { slug: "manufacturer-lead-starter", name: "Manufacturer Lead Starter", price: 114999, compareAtPrice: 134998, isBundle: true, sortOrder: 2, description: "Signature shoot of your products and plant + AI Lead & Sales Agent" });
  console.log(`Catalog ready for ${organization.name}`);
}

main().finally(() => prisma.$disconnect());
