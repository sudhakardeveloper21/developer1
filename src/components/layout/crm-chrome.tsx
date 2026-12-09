import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { CrmTopNavTabs } from "@/components/layout/crm-top-nav-tabs";
import { CrmSidebar } from "@/components/layout/crm-sidebar";
import { Button } from "@/components/ui/button";

export async function CrmChrome({ children }: { children: React.ReactNode }) {
  const profile = await requireStaff();

  return (
    <div className="crm-shell flex min-h-screen flex-col">
      <div className="bg-brand-navy text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div>
            <p className="text-sm font-semibold">Content Club CRM</p>
            <p className="text-xs text-white/70">Internal · Urban Nexus Studio</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-white/80">
            <span className="hidden sm:inline">{profile.fullName ?? profile.email}</span>
            <Button size="sm" variant="secondary" className="text-brand-navy" asChild>
              <Link href="/">Storefront</Link>
            </Button>
            <Button size="sm" variant="outline" className="border-white/30 bg-transparent text-white" asChild>
              <Link href="/api/auth/logout">Logout</Link>
            </Button>
          </div>
        </div>
        <CrmTopNavTabs />
      </div>
      <div className="flex flex-1">
        <CrmSidebar role={profile.role} />
        <main className="min-w-0 flex-1 bg-brand-crm px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}