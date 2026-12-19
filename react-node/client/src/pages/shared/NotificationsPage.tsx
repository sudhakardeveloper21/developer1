import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function NotificationsPage({ endpoint, readAllEndpoint }: { endpoint: string; readAllEndpoint: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: [endpoint], queryFn: () => api<{ rows: any[] }>(endpoint) });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];

  async function markRead(id: string) {
    await api(`${endpoint}/${id}/read`, { method: "POST", body: "{}" });
    await queryClient.invalidateQueries({ queryKey: [endpoint] });
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-semibold text-[#163C6D]">Notifications</h1>
        <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={async () => {
          await api(readAllEndpoint, { method: "POST", body: "{}" });
          await queryClient.invalidateQueries({ queryKey: [endpoint] });
        }}>Mark all read</button>
      </div>
      {rows.length === 0 ? <EmptyState title="No notifications" message="Updates will appear here." /> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className={`rounded-3xl bg-white p-5 ${row.readAt ? "" : "ring-1 ring-[#6E95D1]"}`}>
              <p className="font-semibold text-[#163C6D]">{row.title}</p>
              <p className="mt-1 text-sm text-[#475569]">{row.message}</p>
              <p className="mt-2 text-xs text-[#475569]">{row.readAt ? "Read" : "Unread"}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {row.actionUrl ? <Link className="rounded-full border px-3 py-1 text-sm" to={row.actionUrl}>Open</Link> : null}
                {!row.readAt ? <button className="rounded-full bg-[#163C6D] px-3 py-1 text-sm text-white" onClick={() => markRead(row.id)}>Mark read</button> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
