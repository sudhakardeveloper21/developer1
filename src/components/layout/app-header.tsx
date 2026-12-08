import Link from "next/link";
import { Bell, LogOut, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AppHeader({
  title,
  userName,
  logoutHref = "/api/auth/logout",
  searchBase = "/crm/search",
}: {
  title: string;
  userName?: string | null;
  logoutHref?: string;
  searchBase?: string;
}) {
  return (
    <header className="flex h-14 items-center gap-4 border-b border-brand-border bg-white px-4 md:px-6">
      <h1 className="text-base font-semibold text-brand-navy md:text-lg">{title}</h1>
      <form action={searchBase} className="relative mx-auto hidden max-w-md flex-1 md:block">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-dark/40" />
        <Input name="q" placeholder="Search orders, clients, leads…" className="pl-9" />
      </form>
      <div className="ml-auto flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Notifications" asChild>
          <Link href="/crm/notifications">
            <Bell className="h-4 w-4" />
          </Link>
        </Button>
        <span className="hidden text-sm text-brand-dark/80 sm:inline">{userName}</span>
        <Button variant="outline" size="sm" asChild>
          <Link href={logoutHref}>
            <LogOut className="h-4 w-4" />
            Logout
          </Link>
        </Button>
      </div>
    </header>
  );
}