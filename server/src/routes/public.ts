import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireCsrf } from "../middleware/auth.js";
import { publicCatalog } from "../services/catalog.js";
import { param } from "../types.js";
import { submitRequest } from "../services/subscriptions.js";

export const publicRouter = Router();
const enquiryLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 8, standardHeaders: true, legacyHeaders: false });

publicRouter.get("/catalog", async (_req, res) => {
  res.json({ packages: await publicCatalog() });
});

publicRouter.get("/services", async (_req, res) => {
  const showPrices = process.env.SHOW_PUBLIC_PRICES === "true";
  const rows = await prisma.service.findMany({
    where: { publicationStatus: "published", status: "active" },
    include: { packages: { where: { publicationStatus: "published", archivedAt: null, ...(showPrices ? {} : { isBundle: false }) }, include: { deliverables: true } } },
    orderBy: { sortOrder: "asc" },
  });
  res.json({
    rows: rows.map((service) => ({
      ...service,
      packages: service.packages.map((pkg) => ({
        slug: pkg.slug,
        name: pkg.name,
        description: pkg.shortDescription || pkg.description,
        deliverables: pkg.deliverables,
        ...(showPrices ? { basePrice: pkg.basePrice, gstRate: pkg.gstRate } : {}),
      })),
    })),
  });
});

publicRouter.get("/packages/:slug", async (req, res) => {
  const row = await prisma.package.findFirst({
    where: { slug: param(req, "slug"), publicationStatus: "published", archivedAt: null },
    include: { service: true, deliverables: true, bundleComponents: { include: { component: true } } },
  });
  if (!row) {
    res.status(404).json({ error: "Package not found." });
    return;
  }
  const showPrices = process.env.SHOW_PUBLIC_PRICES === "true";
  res.json({
    row: {
      slug: row.slug,
      name: row.name,
      description: row.description,
      deliverables: row.deliverables,
      turnaroundDays: row.turnaroundDays,
      revisionsIncluded: row.revisionsIncluded,
      ...(showPrices ? { basePrice: row.basePrice, gstRate: row.gstRate } : {}),
    },
  });
});

publicRouter.post("/subscription-requests", enquiryLimit, requireCsrf, async (req, res) => {
  try {
    const body = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().min(8),
      company: z.string().min(1),
      industry: z.string().optional(),
      website: z.string().optional(),
      packageSlug: z.string().min(1),
      message: z.string().optional(),
      consent: z.boolean(),
      companyUrl: z.string().optional(),
    }).parse(req.body);
    const application = await submitRequest({ ...body, honeypot: body.companyUrl });
    res.status(201).json({ id: application.publicId });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Request failed." });
  }
});

publicRouter.get("/subscription-requests/:id", async (req, res) => {
  const application = await prisma.subscriptionApplication.findUnique({
    where: { publicId: String(req.params.id) },
    include: { package: true },
  });
  if (!application) {
    res.status(404).json({ error: "Request not found." });
    return;
  }
  res.json({
    id: application.publicId,
    packageName: application.package.name,
    status: application.status,
    price: process.env.SHOW_PUBLIC_PRICES === "true" ? Number(application.priceSnapshot) : 0,
    gst: process.env.SHOW_PUBLIC_PRICES === "true" ? Number(application.gstSnapshot) : 0,
  });
});
