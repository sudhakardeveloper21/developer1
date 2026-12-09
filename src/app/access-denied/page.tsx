import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function AccessDeniedPage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string }>;
}) {
  const { area } = await searchParams;
  const isCrm = area === "crm";

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4">
      <div className="max-w-md rounded-xl border border-brand-border bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-brand-navy">Access denied</h1>
        <p className="mt-3 text-sm text-brand-dark/75">
          {isCrm
            ? "Client accounts cannot access the staff CRM. Use the client portal instead."
            : "Staff accounts use the CRM dashboard. The client portal is for client logins only."}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild>
            <Link href={isCrm ? "/portal" : "/crm"}>
              {isCrm ? "Go to client portal" : "Go to CRM"}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/api/auth/logout">Sign out</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}