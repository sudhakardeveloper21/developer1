import { CrmChrome } from "@/components/layout/crm-chrome";

export const dynamic = "force-dynamic";

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return <CrmChrome>{children}</CrmChrome>;
}