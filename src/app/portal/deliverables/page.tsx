import { requireClient } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function DeliverablesPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", profile.id)
    .single();

  const { data: items } = client
    ? await supabase
        .from("deliverables")
        .select("id, title, file_type, status, orders(order_number)")
        .eq("client_visible", true)
        .in(
          "order_id",
          (
            await supabase.from("orders").select("id").eq("client_id", client.id)
          ).data?.map((o) => o.id) ?? [],
        )
    : { data: [] };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-brand-navy">Deliverables</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {(items ?? []).map((d) => (
          <li key={d.id} className="rounded-lg border border-brand-border bg-white p-4 text-sm">
            <p className="font-medium">{d.title}</p>
            <p className="text-brand-dark/60">
              {(d.orders as { order_number?: string })?.order_number} · {d.file_type ?? "file"}
            </p>
          </li>
        ))}
      </ul>
      {!items?.length && (
        <p className="text-sm text-brand-dark/60">Deliverables appear after studio delivery.</p>
      )}
    </div>
  );
}