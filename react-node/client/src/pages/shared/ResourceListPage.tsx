import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "../../api";
import { DataTable } from "../../components/DataTable";
import { flattenRow } from "../../utils/rows";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function ResourceListPage({
  title,
  endpoint,
  columns,
  detailBase,
  idKey = "publicId",
}: {
  title: string;
  endpoint: string;
  columns: Array<{ key: string; label: string; status?: boolean }>;
  detailBase?: string;
  idKey?: string;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const query = useQuery({
    queryKey: [endpoint],
    queryFn: () => api<{ rows: Array<Record<string, unknown>> }>(endpoint),
  });
  const filtered = useMemo(() => {
    const source = (query.data?.rows || []).map((row) => flattenRow(row));
    if (!q) return source;
    return source.filter((row) => JSON.stringify(row).toLowerCase().includes(q.toLowerCase()));
  }, [query.data, q]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;

  return (
    <section>
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="text-3xl font-semibold text-[#163C6D]">{title}</h1>
        <input value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Search" className="rounded-xl border bg-white px-3 py-2 text-sm" />
      </div>
      {filtered.length === 0 ? <EmptyState title={`No ${title.toLowerCase()} found`} message="No matching records in your organization." /> : (
        <>
          <DataTable rows={rows} columns={columns} detailBase={detailBase} idKey={idKey} />
          <div className="mt-4 flex items-center justify-between text-sm">
            <p>{filtered.length} records</p>
            <div className="flex gap-2">
              <button className="rounded-full border px-3 py-1" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page} of {pageCount}</span>
              <button className="rounded-full border px-3 py-1" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
