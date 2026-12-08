import Link from "next/link";
import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function PortalChrome({ children }: { children: React.ReactNode }) {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("business_name")
    .eq("user_id", profile.id)
    .maybeSingle();

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream">
      <header className="border-b border-brand-border bg-brand-cream">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <p className="text-sm font-semibold text-brand-navy">
            Content Club <span className="font-normal text-brand-dark/55">by Urban Nexus</span>
          </p>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/portal/tasks" className="text-brand-dark/80 hover:text-brand-navy">
              My tasks
            </Link>
            <Link href="/portal/orders" className="text-brand-dark/80 hover:text-brand-navy">
              My orders
            </Link>
            <Link href="/checkout" className="text-brand-dark/80 hover:text-brand-navy">
              Buy more
            </Link>
            <Button size="sm" variant="outline" asChild>
              <Link href="/api/auth/logout">Logout</Link>
            </Button>
          </nav>
        </div>
        {client?.business_name && (
          <p className="mx-auto max-w-5xl px-4 pb-2 text-sm font-medium text-brand-navy md:px-6">
            {client.business_name}
          </p>
        )}
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}

export function PortalSubNav({ active }: { active: string }) {
  const links = [
    { href: "/portal/tasks", label: "Tasks" },
    { href: "/portal/orders", label: "Orders" },
    { href: "/portal/deliverables", label: "Deliveries" },
    { href: "/portal/calendar", label: "Calendar" },
    { href: "/portal/subscription", label: "Subscription" },
    { href: "/portal/settings", label: "Settings" },
  ];
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-brand-border pb-2">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "whitespace-nowrap rounded-md px-3 py-1.5 text-sm",
            active.startsWith(l.href)
              ? "bg-white font-medium text-brand-navy shadow-sm"
              : "text-brand-dark/70 hover:bg-white/60",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}