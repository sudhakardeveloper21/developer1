import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui";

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
      <PageHeader title="Notifications" actions={
        <Button onClick={async () => {
          await api(readAllEndpoint, { method: "POST", body: "{}" });
          await queryClient.invalidateQueries({ queryKey: [endpoint] });
        }}>Mark all read</Button>
      } />
      {rows.length === 0 ? <EmptyState title="No notifications" message="Updates will appear here." /> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Card className={row.readAt ? "" : "ring-1 ring-[#6E95D1]"}>
                <p className="font-semibold">{row.title}</p>
                <p className="mt-1 text-sm text-[#475569]">{row.message}</p>
                <p className="mt-2 text-xs text-[#64748B]">{row.readAt ? "Read" : "Unread"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {row.actionUrl ? <Link className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm" to={row.actionUrl}>Open</Link> : null}
                  {!row.readAt ? <Button onClick={() => markRead(row.id)}>Mark read</Button> : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
