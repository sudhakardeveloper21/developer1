import { CrmChrome } from "@/components/layout/crm-chrome";
import { requireStaff } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireStaff();

  return <CrmChrome profile={profile}>{children}</CrmChrome>;
}