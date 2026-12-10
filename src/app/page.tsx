import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PublicNav } from "@/components/layout/public-nav";
import { PackageLineTabs } from "@/components/storefront/package-line-tabs";
import {
  HOW_IT_WORKS,
  VERIFIED_BRAND_SHOOT_PACKAGES,
  VERIFIED_BUNDLES,
} from "@/lib/data/verified-packages";
import { formatINRFromPaise } from "@/lib/utils";
import { cn } from "@/lib/utils";

const SAMPLES = [
  "Sample AI product shot",
  "Sample 15s reel",
  "Sample carousel",
  "Sample brand film still",
] as const;

const SAMPLE_TILE_BG = [
  "bg-white border border-brand-border",
  "bg-brand-surface border border-brand-border",
  "bg-brand-surface border border-brand-border",
  "bg-white border border-brand-border",
] as const;

export default function StorefrontPage() {
  return (
    <div className="min-h-screen bg-brand-cream">
      <PublicNav variant="opening" />

      {/* Hero — Phase 1 refresh */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#0f2744] via-[#163c6d] to-[#1a4d7a] opacity-[0.97]"
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2 md:items-center md:px-6 md:py-20 lg:py-24">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/70">
            AI RUNS FAST. HUMANS RUN DEEP.
          </p>
          <h1 className="mt-4 text-[1.75rem] font-bold leading-[1.12] text-white sm:text-4xl lg:text-[2.65rem]">
            Premium AI brand creative
            <br />
            at a fixed price.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/80">
            Pick a package, sign in, activate your plan in the portal—no payment gateway in Phase 1.
            Made in Visakhapatnam by Urban Nexus.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              size="lg"
              className="h-11 rounded-full bg-white px-6 text-sm font-semibold text-brand-navy hover:bg-white/90"
              asChild
            >
              <Link href="/checkout?package=spark">Start with Spark · ₹12,999</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 rounded-full border-white/40 bg-transparent px-6 text-sm font-semibold text-white hover:bg-white/10"
              asChild
            >
              <Link href="#packages">See all packages</Link>
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {SAMPLES.map((label, i) => (
            <div
              key={label}
              className={cn(
                "flex aspect-[5/4] items-end rounded-xl p-3 text-xs font-medium text-brand-dark/50",
                SAMPLE_TILE_BG[i],
              )}
            >
              [{label}]
            </div>
          ))}
        </div>
        </div>
      </section>

      {/* Packages */}
      <section id="packages" className="mx-auto max-w-6xl px-4 pb-14 md:px-6">
        <h2 className="text-3xl font-bold text-brand-navy md:text-4xl">Packages</h2>
        <PackageLineTabs>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-brand-dark/75 md:text-[15px]">
            Product images and short videos made with Claude and Higgsfield, finished by our
            designers. No studio, no models.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {VERIFIED_BRAND_SHOOT_PACKAGES.map((pkg) => (
              <article
                key={pkg.code}
                className="flex flex-col rounded-xl border border-brand-border bg-white p-5 shadow-[0_1px_3px_rgba(16,29,48,0.06)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xl font-bold text-brand-navy">{pkg.name}</h3>
                  {pkg.badge && (
                    <span className="shrink-0 rounded-md bg-brand-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-accent">
                      {pkg.badge}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-2xl font-bold text-brand-navy">
                  {formatINRFromPaise(pkg.pricePaise)}
                  <span className="text-sm font-normal text-brand-dark/55"> one-time</span>
                </p>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-brand-dark/80">
                  {pkg.summary}
                </p>
                <p className="mt-3 text-xs text-brand-dark/55">{pkg.turnaround}</p>
                <Button className="mt-6 w-full rounded-lg" asChild>
                  <Link href={`/checkout?package=${pkg.code}`}>Choose {pkg.name}</Link>
                </Button>
              </article>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-brand-dark/55">All prices exclude 18% GST.</p>
        </PackageLineTabs>
      </section>

      {/* Bundles */}
      <section id="bundles" className="mx-auto max-w-6xl px-4 pb-14 md:px-6">
        <h2 className="text-3xl font-bold text-brand-navy md:text-4xl">Bundles</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {VERIFIED_BUNDLES.map((b, index) => {
            const featured = index === 0;
            return (
              <article
                key={b.code}
                className={cn(
                  "rounded-xl p-5 md:p-6",
                  featured
                    ? "bg-brand-navy text-white shadow-md"
                    : "border border-brand-border bg-white",
                )}
              >
                <h3 className={cn("text-lg font-bold", featured ? "text-white" : "text-brand-navy")}>
                  {b.name}
                </h3>
                <p
                  className={cn(
                    "mt-2 text-sm leading-relaxed",
                    featured ? "text-white/85" : "text-brand-dark/75",
                  )}
                >
                  {b.description}
                </p>
                <p className="mt-5 text-xl font-bold">
                  <span className={featured ? "text-white" : "text-brand-navy"}>
                    {formatINRFromPaise(b.pricePaise)}
                  </span>{" "}
                  <span
                    className={cn(
                      "text-sm font-normal line-through",
                      featured ? "text-white/50" : "text-brand-dark/40",
                    )}
                  >
                    {formatINRFromPaise(b.compareAtPaise)}
                  </span>
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 pb-16 md:px-6">
        <h2 className="text-3xl font-bold text-brand-navy md:text-4xl">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-brand-border bg-white p-5"
            >
              <p className="text-base font-bold text-brand-navy">
                {item.step} {item.title}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-brand-dark/75">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-brand-navy py-10 text-white">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <p className="font-semibold">Content Club — Urban Nexus</p>
          <p className="mt-1 text-sm text-white/70">AI RUNS FAST. HUMANS RUN DEEP.</p>
        </div>
      </footer>
    </div>
  );
}