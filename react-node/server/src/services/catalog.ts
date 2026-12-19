import { prisma } from "../db.js";

function currentPrice(pkg: { promotionalPrice: unknown; basePrice: unknown }) {
  const promo = pkg.promotionalPrice == null ? 0 : Number(pkg.promotionalPrice);
  return promo > 0 ? promo : Number(pkg.basePrice);
}

export async function publicCatalog() {
  const packages = await prisma.package.findMany({
    where: { publicationStatus: "published", homepageVisible: true, archivedAt: null },
    include: { service: true, deliverables: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return packages.map((pkg) => {
    const price = currentPrice(pkg);
    const gst = Number((price * Number(pkg.gstRate) / 100).toFixed(2));
    return {
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      badge: pkg.badge,
      description: pkg.shortDescription || pkg.description,
      price,
      gst,
      gstRate: Number(pkg.gstRate),
      isBundle: pkg.isBundle,
      enquiryOnly: pkg.enquiryOnly || price <= 0,
      serviceSlug: pkg.service.slug,
      serviceName: pkg.service.name,
      deliverables: pkg.deliverables.map((line) => line.text),
      turnaroundDays: pkg.turnaroundDays,
      revisionsIncluded: pkg.revisionsIncluded,
      ctaText: pkg.ctaText,
      compareAtPrice: pkg.compareAtPrice == null ? null : Number(pkg.compareAtPrice),
      featured: pkg.featured,
    };
  });
}
