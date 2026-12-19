import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, download } from "../../api";
import { DataTable } from "../../components/DataTable";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function ReportsPage({ endpoint, kinds }: { endpoint: string; kinds: Array<[string, string]> }) {
  const [kind, setKind] = useState(kinds[0][0]);
  const query = useQuery({
    queryKey: [endpoint, kind],
    queryFn: () => api<any>(`${endpoint}?kind=${kind}`),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const report = query.data;
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Reports</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {kinds.map(([value, label]) => (
          <button key={value} className={`rounded-full px-4 py-2 text-sm ${kind === value ? "bg-[#163C6D] text-white" : "bg-white"}`} onClick={() => setKind(value)}>{label}</button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <button className="rounded-full bg-white px-4 py-2 text-sm" onClick={() => download(`${endpoint}?kind=${kind}&download=csv`, "content-club-report.csv")}>Download CSV</button>
        <button className="rounded-full bg-white px-4 py-2 text-sm" onClick={() => download(`${endpoint}?kind=${kind}&download=pdf`, "content-club-report.pdf")}>Download PDF</button>
      </div>
      <p className="mt-4 text-sm text-[#475569]">{report.title} · {report.owner} · billed ₹{report.totals?.billed} · outstanding ₹{report.totals?.outstanding}</p>
      <div className="mt-4">
        <DataTable rows={report.rows || []} columns={[{ key: "id", label: "ID" }, { key: "name", label: "Name" }, { key: "status", label: "Status", status: true }, { key: "date", label: "Date" }]} idKey="id" />
      </div>
    </section>
  );
}
