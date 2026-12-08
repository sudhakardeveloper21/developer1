import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINRFromPaise, relationOne } from "@/lib/utils";

export default async function SubscriptionPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", profile.id)
    .single();

  const { data: sub } = client
    ? await supabase
        .from("subscriptions")
        .select("status, monthly_price_paise, renewal_date, packages(name)")
        .eq("client_id", client.id)
        .eq("status", "active")
        .maybeSingle()
    : { data: null };

  if (!sub) {
    return <p className="text-sm text-brand-dark/70">No active subscription.</p>;
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-brand-navy">
        {relationOne(
          sub.packages as { name: string } | { name: string }[] | null | undefined,
        )?.name}
      </h2>
      <p className="mt-2 text-sm text-brand-dark/80">
        {formatINRFromPaise(sub.monthly_price_paise)} / month · Renews {sub.renewal_date}
      </p>
    </div>
  );
}