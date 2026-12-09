import Link from "next/link";
import { Button } from "@/components/ui/button";

const COPY: Record<string, { title: string; body: string }> = {
  profile_missing: {
    title: "Profile not configured",
    body: "Your sign-in succeeded, but no staff or client profile exists for this account yet. Contact Urban Nexus support or your administrator.",
  },
  profile_inactive: {
    title: "Account inactive",
    body: "Your profile exists but is marked inactive. Contact your administrator to re-enable access.",
  },
  profile_access: {
    title: "Could not load your profile",
    body: "You are signed in, but the application could not read your profile from the database. This is usually a temporary issue or a permissions configuration problem. Try again in a moment or contact support.",
  },
};

export default async function AccountIssuePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; next?: string }>;
}) {
  const { code = "profile_access", next } = await searchParams;
  const content = COPY[code] ?? COPY.profile_access;

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4">
      <div className="max-w-md rounded-xl border border-brand-border bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-brand-navy">{content.title}</h1>
        <p className="mt-3 text-sm text-brand-dark/75">{content.body}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button asChild className="flex-1">
            <Link href={next?.startsWith("/") ? next : "/crm"}>Try again</Link>
          </Button>
          <Button asChild variant="outline" className="flex-1">
            <Link href="/api/auth/logout">Sign out</Link>
          </Button>
        </div>
        <p className="mt-4 text-center text-xs text-brand-dark/50">
          Your Supabase session may still be valid — only profile access failed.
        </p>
      </div>
    </div>
  );
}