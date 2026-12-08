import { requireClient } from "@/lib/auth/session";

export default async function PortalSettingsPage() {
  await requireClient();
  return (
    <p className="text-sm text-brand-dark/70">
      Account settings and privacy / data deletion requests — contact{" "}
      <a href="mailto:hello@urbannexus.example" className="text-brand-navy underline">
        support
      </a>
      .
    </p>
  );
}