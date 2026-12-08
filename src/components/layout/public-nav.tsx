import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#packages", label: "Packages" },
  { href: "/#bundles", label: "Bundles" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/login?next=/portal/orders", label: "My orders" },
] as const;

export function PublicNav({
  className,
  variant = "opening",
}: {
  className?: string;
  variant?: "opening" | "cream" | "light";
}) {
  const isOpening = variant === "opening";

  return (
    <header
      className={cn(
        isOpening ? "bg-brand-navy text-white" : "border-b border-brand-border",
        !isOpening && variant === "cream" && "bg-brand-cream",
        !isOpening && variant === "light" && "bg-white",
        className,
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-4">
        <Link href="/" className="min-w-0">
          <p
            className={cn(
              "text-sm font-semibold tracking-tight",
              isOpening ? "text-white" : "text-brand-navy",
            )}
          >
            Content Club{" "}
            <span className={cn("font-normal", isOpening ? "text-white/75" : "text-brand-dark/60")}>
              by Urban Nexus
            </span>
          </p>
        </Link>
        <div className="flex flex-wrap items-center gap-4 md:gap-8">
          <nav
            className={cn(
              "hidden items-center gap-6 text-sm md:flex",
              isOpening ? "text-white/90" : "text-brand-dark/80",
            )}
          >
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "hover:underline",
                  isOpening ? "hover:text-white" : "hover:text-brand-navy",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <PublicNavCta opening={isOpening} />
        </div>
      </div>
    </header>
  );
}

function PublicNavCta({ opening }: { opening: boolean }) {
  if (opening) {
    return (
      <Button
        size="sm"
        className="bg-white text-brand-navy hover:bg-brand-cream"
        asChild
      >
        <Link href="/checkout">Start an order</Link>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild>
        <Link href="/login">Login</Link>
      </Button>
      <Button size="sm" asChild>
        <Link href="/checkout">Start an order</Link>
      </Button>
    </div>
  );
}