import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";

export default async function CrmClientTasksPage() {
  await requireStaff();
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("client_tasks")
    .select(
      "id, task_number, title, status, submitted_at, clients(business_name), service_name, package_name",
    )
    .order("submitted_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <h1 className="text-xl font-semibold text-brand-navy">Client portal tasks</h1>
      <p className="mt-1 text-sm text-brand-dark/65">
        Clients add tasks after you register them. Open a task to assign staff and move it through production.
      </p>

      {error ? (
        <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          Client tasks table is not available yet. Run migration{" "}
          <code className="text-xs">20251208180000_client_tasks.sql</code> in Supabase.
        </p>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-lg border border-brand-border bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-brand-border bg-brand-crm text-brand-dark/70">
            <tr>
              <th className="px-4 py-2.5 font-medium">Task</th>
              <th className="px-4 py-2.5 font-medium">Client</th>
              <th className="px-4 py-2.5 font-medium">Service</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Submitted</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((row) => {
              const clientRow = row.clients as { business_name?: string } | { business_name?: string }[] | null;
              const business = Array.isArray(clientRow) ? clientRow[0]?.business_name : clientRow?.business_name;
              return (
                <tr key={row.id} className="border-b border-brand-border/80 last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/crm/tasks/${row.id}`} className="font-medium text-brand-navy hover:underline">
                      {row.task_number}
                    </Link>
                    <p className="text-brand-dark/60">{row.title}</p>
                  </td>
                  <td className="px-4 py-3">{business ?? "—"}</td>
                  <td className="px-4 py-3">
                    {row.service_name ?? "—"}
                    {row.package_name ? ` · ${row.package_name}` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="capitalize">
                      {String(row.status).replace(/_/g, " ")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-brand-dark/65">{row.submitted_at?.slice(0, 10)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows?.length && !error ? (
          <p className="px-4 py-8 text-center text-sm text-brand-dark/60">No portal tasks yet.</p>
        ) : null}
      </div>
    </div>
  );
}