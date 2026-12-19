import { CLIENT_NAV } from "../routes/nav";
import { AppShell } from "./AppShell";

export function ClientPortalLayout() {
  return <AppShell workspace="Client Portal" items={CLIENT_NAV} portal="/client" />;
}
