import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function PackageDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["package", id], queryFn: () => api<any>(`/api/admin/packages/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/admin/packages/${id}`, {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          description: form.get("description"),
          basePrice: Number(form.get("basePrice")),
          gstRate: Number(form.get("gstRate")),
          publicationStatus: form.get("publicationStatus"),
          homepageVisible: form.get("homepageVisible") === "on",
          featured: form.get("featured") === "on",
          turnaroundDays: Number(form.get("turnaroundDays")),
          revisionsIncluded: Number(form.get("revisionsIncluded")),
          taskAllowance: Number(form.get("taskAllowance")),
          orderAllowance: Number(form.get("orderAllowance")),
          deliverables: String(form.get("deliverables") || "").split("\n").map((line) => line.trim()).filter(Boolean),
        }),
      });
      setMessage("Package updated. Existing subscriptions keep their agreed prices.");
      await queryClient.invalidateQueries({ queryKey: ["package", id] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed.");
    }
  }

  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.name}</h1>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      <input name="name" defaultValue={row.name} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <textarea name="description" defaultValue={row.description} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="basePrice" type="number" defaultValue={row.basePrice} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="gstRate" type="number" defaultValue={row.gstRate} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <select name="publicationStatus" defaultValue={row.publicationStatus} className="mt-3 w-full rounded-xl border px-3 py-2">
        <option value="draft">draft</option>
        <option value="published">published</option>
        <option value="archived">archived</option>
      </select>
      <label className="mt-3 flex gap-2 text-sm"><input name="homepageVisible" type="checkbox" defaultChecked={row.homepageVisible} /> Homepage visible</label>
      <label className="mt-2 flex gap-2 text-sm"><input name="featured" type="checkbox" defaultChecked={row.featured} /> Featured</label>
      <input name="turnaroundDays" type="number" defaultValue={row.turnaroundDays} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="revisionsIncluded" type="number" defaultValue={row.revisionsIncluded} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="taskAllowance" type="number" defaultValue={row.taskAllowance} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="orderAllowance" type="number" defaultValue={row.orderAllowance} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <textarea name="deliverables" defaultValue={(row.deliverables || []).map((line: any) => line.text).join("\n")} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save package</button>
        <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={async () => { await api(`/api/admin/packages/${id}/duplicate`, { method: "POST", body: "{}" }); setMessage("Unpublished copy created."); }}>Duplicate as unpublished</button>
        <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={async () => { await api(`/api/admin/packages/${id}/archive`, { method: "POST", body: JSON.stringify({ restore: Boolean(row.archivedAt) }) }); setMessage("Package archive state updated."); }}> {row.archivedAt ? "Restore" : "Archive"}</button>
      </div>
    </form>
  );
}
