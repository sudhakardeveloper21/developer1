"use client";

import { useSearchParams } from "next/navigation";
import { useState, Suspense, useMemo } from "react";
import Link from "next/link";
import {
  EXTRA_VIDEO_ADDON_PAISE,
  VERIFIED_BRAND_SHOOT_PACKAGES,
} from "@/lib/data/verified-packages";
import { formatINRFromPaise } from "@/lib/utils";
import { calculateTotalPaise } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PublicNav } from "@/components/layout/public-nav";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { getPublicPaymentMode } from "@/lib/payment-mode";

const PLATFORMS = [
  "Instagram",
  "Meta ads",
  "Website",
  "Amazon / Flipkart",
  "WhatsApp catalogue",
] as const;

const GST_BPS = 1800;

function SummaryRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-brand-dark/65">{label}</dt>
      <dd className={bold ? "font-semibold text-brand-navy" : ""}>{value}</dd>
    </div>
  );
}

function CheckoutForm() {
  const params = useSearchParams();
  const initial = params.get("package") ?? "spark";
  const [packageCode, setPackageCode] = useState(initial);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [extraVideo, setExtraVideo] = useState(false);
  const [loading, setLoading] = useState(false);

  const selected = VERIFIED_BRAND_SHOOT_PACKAGES.find((p) => p.code === packageCode);
  const subtotal = (selected?.pricePaise ?? 0) + (extraVideo ? EXTRA_VIDEO_ADDON_PAISE : 0);
  const { gstPaise, totalPaise } = useMemo(
    () => calculateTotalPaise(subtotal, GST_BPS),
    [subtotal],
  );

  const paymentMode = getPublicPaymentMode();
  const isDemo = paymentMode === "demo";

  async function pay() {
    if (isDemo && !email) {
      toast({ title: "Email required", description: "Use the email on your client account." });
      return;
    }
    setLoading(true);
    const res = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageCode,
        clientEmail: email,
        clientName: name,
        extraVideo,
      }),
    });
    const data = await res.json();
    setLoading(false);

    if (res.status === 401 && data.code === "AUTH_REQUIRED") {
      window.location.href = `/login?next=${encodeURIComponent(`/checkout?package=${packageCode}`)}`;
      return;
    }

    if (!res.ok) {
      toast({ title: "Checkout unavailable", description: data.error ?? "Try again later" });
      return;
    }

    if (data.mode === "demo" && data.redirectUrl) {
      window.location.href = data.redirectUrl;
      return;
    }

    if (!data.razorpayOrderId) {
      toast({
        title: "Payments not configured",
        description: data.error ?? `Total would be ${formatINRFromPaise(totalPaise)} incl. GST`,
      });
      return;
    }

    const RazorpayCtor = (window as unknown as { Razorpay?: new (o: unknown) => { open: () => void } })
      .Razorpay;
    if (!RazorpayCtor) {
      toast({ title: "Add Razorpay checkout.js for live payments" });
      return;
    }

    new RazorpayCtor({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      order_id: data.razorpayOrderId,
      name: "Content Club",
      description: data.package.name,
      prefill: { email, name },
    }).open();
  }

  return (
    <div className="min-h-screen bg-brand-cream">
      <PublicNav variant="cream" />
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-6">
        <p className="text-sm text-brand-dark/65">
          <span className="text-brand-navy">1 · Package ✓</span>
          <span className="mx-2">·</span>
          <span className="font-medium text-brand-navy">2 · Brief</span>
          <span className="mx-2">·</span>
          <span>3 · Pay</span>
        </p>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
          <section className="rounded-lg border border-brand-border bg-white p-5 md:p-6">
            <h1 className="text-xl font-semibold text-brand-navy">Tell us about your brand</h1>
            <p className="mt-1 text-sm text-brand-dark/70">
              Takes about 6 minutes. Your turnaround starts when this brief is complete.
            </p>
            <form className="mt-6 space-y-4" onSubmit={(e) => e.preventDefault()}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input placeholder="Business name" value={name} onChange={(e) => setName(e.target.value)} />
                <Input placeholder="Category" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-dashed border-brand-border bg-brand-crm/40 p-6 text-center text-sm text-brand-dark/60">
                  Product photos (3–10)
                  <br />
                  Drop photos or browse
                </div>
                <div className="rounded-md border border-dashed border-brand-border bg-brand-crm/40 p-6 text-center text-sm text-brand-dark/60">
                  Logo (PNG or SVG)
                  <br />
                  Drop logo or browse
                </div>
              </div>
              <textarea
                className="min-h-[88px] w-full rounded-md border border-brand-border p-3 text-sm"
                placeholder="What should people feel or notice first?"
              />
              <div>
                <p className="mb-2 text-sm font-medium text-brand-dark">Where will you use these?</p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => (
                    <span
                      key={p}
                      className="rounded-md border border-brand-border bg-brand-crm/50 px-2 py-1 text-xs"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
              <Input placeholder="Video voice-over preference" />
              <Input placeholder="Brands you like the look of (optional)" />
              <label className="flex gap-2 text-xs leading-relaxed text-brand-dark/80">
                <input type="checkbox" className="mt-0.5" />
                I own these photos and logo. I understand the visuals are AI-generated and consent to
                usage terms.
              </label>
            </form>
          </section>

          <aside>
            <div className="rounded-lg border border-brand-border bg-white p-5">
              <p className="text-sm font-semibold text-brand-navy">
                Brand Shoot · {selected?.name ?? "Package"}
              </p>
              <p className="mt-1 text-xs text-brand-dark/65">{selected?.summary}</p>
              <select
                className="mt-4 flex h-10 w-full rounded-md border border-brand-border px-3 text-sm"
                value={packageCode}
                onChange={(e) => setPackageCode(e.target.value)}
              >
                {VERIFIED_BRAND_SHOOT_PACKAGES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
              <dl className="mt-4 space-y-2 text-sm">
                <SummaryRow
                  label="Package"
                  value={formatINRFromPaise(subtotal - (extraVideo ? EXTRA_VIDEO_ADDON_PAISE : 0))}
                />
                {extraVideo && (
                  <SummaryRow
                    label="Extra 15s video"
                    value={formatINRFromPaise(EXTRA_VIDEO_ADDON_PAISE)}
                  />
                )}
                <SummaryRow label="GST 18%" value={formatINRFromPaise(gstPaise)} />
                <SummaryRow label="Total" value={formatINRFromPaise(totalPaise)} bold />
              </dl>
              <Input
                className="mt-4"
                type="email"
                placeholder="Email for invoice"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button className="mt-4 w-full" disabled={loading || !email || !name} onClick={pay}>
                {isDemo
                  ? `Place demo order (${formatINRFromPaise(totalPaise)} — no charge)`
                  : `Pay ${formatINRFromPaise(totalPaise)} with Razorpay`}
              </Button>
              <p className="mt-2 text-center text-xs text-brand-dark/55">
                {isDemo
                  ? "Sign in with your client account. No payment is collected in demo mode."
                  : "UPI, cards and netbanking. GST invoice by email."}
              </p>
              <button
                type="button"
                onClick={() => setExtraVideo(!extraVideo)}
                className={cn(
                  "mt-4 w-full rounded-lg border border-brand-border p-3 text-left text-sm transition-colors",
                  extraVideo && "border-brand-navy bg-brand-surface/40",
                )}
              >
                <p className="font-medium text-brand-navy">Add for ₹4,999</p>
                <p className="text-xs text-brand-dark/65">One more 15s video, same products.</p>
              </button>
              <Button variant="ghost" className="mt-3 w-full" asChild>
                <Link href="/">Back to storefront</Link>
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading checkout…</div>}>
      <CheckoutForm />
    </Suspense>
  );
}