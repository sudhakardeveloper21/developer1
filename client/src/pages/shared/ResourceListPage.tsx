import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "../../api";
import { DataTable, EmptyState, ErrorState, Input, LoadingState, PageHeader, Select } from "../../components/ui";
import { flattenRow } from "../../utils/rows";

export function ResourceListPage({
  title,
  endpoint,
  columns,
  detailBase,
  idKey = "publicId",
  nested = false,
  rowsOverride,
  emptyTitle,
  emptyMessage,
}: {
  title: string;
  endpoint: string;
  columns: Array<{ key: string; label: string; status?: boolean; money?: boolean }>;
  detailBase?: string;
  idKey?: string;
  nested?: boolean;
  rowsOverride?: Array<Record<string, unknown>>;
  emptyTitle?: string;
  emptyMessage?: string;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const query = useQuery({
    queryKey: [endpoint],
    queryFn: () => api<{ rows: Array<Record<string, unknown>> }>(endpoint),
  });
  const flattened = useMemo(() => (rowsOverride || query.data?.rows || []).map((row) => flattenRow(row)), [query.data, rowsOverride]);
  const statuses = useMemo(() => Array.from(new Set(flattened.map((row) => String(row.status || row.workflowStage || row.lifecycleStage || "")).filter(Boolean))), [flattened]);
  const filtered = useMemo(() => {
    return flattened.filter((row) => {
      const matchesQuery = !q || JSON.stringify(row).toLowerCase().includes(q.toLowerCase());
      const rowStatus = String(row.status || row.workflowStage || row.lifecycleStage || "");
      return matchesQuery && (!status || rowStatus === status);
    });
  }, [flattened, q, status]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />;

  return (
    <section>
      {nested ? <h2 className="mb-2 text-lg font-semibold">{title}</h2> : <PageHeader title={title} description={`${filtered.length} records in your workspace.`} />}
      {nested ? <p className="mb-4 text-sm text-[#475569]">{filtered.length} records in your workspace.</p> : null}
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <Input value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Search" />
        {statuses.length > 0 ? (
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {statuses.map((item) => <option key={item} value={item}>{item.replace(/_/g, " ")}</option>)}
          </Select>
        ) : null}
      </div>
      {filtered.length === 0 ? (
        flattened.length === 0 && !q && !status
          ? <EmptyState title={emptyTitle || `No ${title.toLowerCase()} found`} message={emptyMessage || "No matching records in your organization."} />
          : <EmptyState title={`No ${title.toLowerCase()} found`} message="No matching records in your organization." />
      ) : (
        <>
          <DataTable rows={rows} columns={columns} detailBase={detailBase} idKey={idKey} />
          <div className="mt-4 flex items-center justify-between text-sm text-[#475569]">
            <p>{filtered.length} records</p>
            <div className="flex gap-2">
              <button className="rounded-lg border border-[#E2E8F0] px-3 py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page} of {pageCount}</span>
              <button className="rounded-lg border border-[#E2E8F0] px-3 py-1.5" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
