import Link from "next/link";
import { Button } from "@/components/ui/button";

export function UpgradeCard() {
  return (
    <div className="rounded-lg bg-brand-navy p-5 text-white md:p-6">
      <p className="text-xs font-medium uppercase tracking-wider text-white/70">For your next month</p>
      <h3 className="mt-2 text-lg font-semibold">Add 4 AI reels with Creative Growth</h3>
      <p className="mt-2 text-sm text-white/85">
        24 pieces a month including 4 reels (15s). Configure exact pricing in admin when subscription
        catalog is approved.
      </p>
      <Button
        variant="secondary"
        className="mt-4 bg-white text-brand-navy hover:bg-brand-cream"
        asChild
      >
        <Link href="/portal/subscription">View upgrade options</Link>
      </Button>
    </div>
  );
}