import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, download } from "../../api";
import { Button, DataTable, ErrorState, LoadingState, PageHeader } from "../../components/ui";
import { formatINR } from "../../lib/format";

export function ReportsPage({ endpoint, kinds }: { endpoint: string; kinds: Array<[string, string]> }) {
  const [kind, setKind] = useState(kinds[0][0]);
  const query = useQuery({
    queryKey: [endpoint, kind],
    queryFn: () => api<any>(`${endpoint}?kind=${kind}`),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />;
  const report = query.data;
  return (
    <section>
      <PageHeader title="Reports" description={`${report.title} · ${report.owner}`} />
      <div className="flex flex-wrap gap-2">
        {kinds.map(([value, label]) => (
          <button key={value} className={`rounded-lg px-3 py-2 text-sm ${kind === value ? "bg-[#163C6D] text-white" : "border border-[#E2E8F0] bg-white"}`} onClick={() => setKind(value)}>{label}</button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" onClick={() => download(`${endpoint}?kind=${kind}&download=csv`, "content-club-report.csv")}>Download CSV</Button>
        <Button variant="secondary" onClick={() => download(`${endpoint}?kind=${kind}&download=pdf`, "content-club-report.pdf")}>Download PDF</Button>
      </div>
      <p className="mt-4 text-sm text-[#475569]">Billed {formatINR(report.totals?.billed)} · outstanding {formatINR(report.totals?.outstanding)}</p>
      <div className="mt-4">
        <DataTable rows={report.rows || []} columns={[{ key: "id", label: "ID" }, { key: "name", label: "Name" }, { key: "status", label: "Status", status: true }, { key: "date", label: "Date" }]} idKey="id" />
      </div>
    </section>
  );
}
