import { Link } from "react-router-dom";
import { StatusBadge } from "./StatusBadge";

type Column = { key: string; label: string; status?: boolean };

export function DataTable({
  rows,
  columns,
  detailBase,
  idKey = "publicId",
}: {
  rows: Array<Record<string, unknown>>;
  columns: Column[];
  detailBase?: string;
  idKey?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-3xl bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b text-[#475569]">
          <tr>{columns.map((column) => <th key={column.key} className="px-4 py-3 font-medium">{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const id = String(row[idKey] || row.id || index);
            return (
              <tr key={id} className="border-b last:border-0">
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3">
                    {column.status ? <StatusBadge value={String(row[column.key] ?? "")} /> : String(row[column.key] ?? "")}
                  </td>
                ))}
                {detailBase ? <td className="px-4 py-3"><Link className="font-semibold text-[#163C6D]" to={`${detailBase}/${id}`}>Open</Link></td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
