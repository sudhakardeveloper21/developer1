import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, download } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function ClientContractsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["client-contracts"], queryFn: () => api<{ rows: any[] }>("/api/client/contracts") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Contracts</h1>
      {rows.length === 0 ? <EmptyState title="No contracts" message="Contracts issued to your account will appear here." /> : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li key={row.publicId} className="rounded-3xl bg-white p-5">
              <p className="font-semibold">{row.title}</p>
              <div className="mt-3 flex gap-2">
                <button className="rounded-full border px-4 py-2 text-sm" onClick={() => download(`/api/client/contracts/${row.publicId}/download`, `${row.publicId}.pdf`)}>Download</button>
                <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={async () => {
                  await api(`/api/client/contracts/${row.publicId}/acknowledge`, { method: "POST", body: "{}" });
                  await queryClient.invalidateQueries({ queryKey: ["client-contracts"] });
                }}>Acknowledge</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
