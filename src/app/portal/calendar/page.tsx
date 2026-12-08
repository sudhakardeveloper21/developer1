import { requireClient } from "@/lib/auth/session";

export default async function CalendarPage() {
  await requireClient();
  return (
    <p className="text-sm text-brand-dark/70">
      Content calendar appears when an active creative subscription is linked to your account.
    </p>
  );
}