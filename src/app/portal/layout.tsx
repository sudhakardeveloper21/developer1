import { PortalChrome } from "@/components/layout/portal-chrome";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalChrome>{children}</PortalChrome>;
}