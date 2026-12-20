import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { Button, Card, CurrencyInput, ErrorState, Field, Input, LoadingState, PageHeader, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";
import { useToast } from "../../components/Toast";

export function PackageDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["package", id], queryFn: () => api<any>(`/api/admin/packages/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;

  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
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
    toast("Package updated. Existing subscriptions keep their agreed prices.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["package", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.name} description="Catalogue edits do not change agreed subscription prices." actions={<Button onClick={() => setOpen(true)}>Edit package</Button>} />
        <StatusBadge value={row.publicationStatus} />
        <p className="mt-3 text-sm text-[#475569]">{row.description}</p>
        <p className="mt-3 text-sm tabular">{formatINR(row.basePrice)} · GST {row.gstRate}%</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={async () => { await api(`/api/admin/packages/${id}/duplicate`, { method: "POST", body: "{}" }); toast("Unpublished copy created."); }}>Duplicate as unpublished</Button>
          <Button type="button" variant="secondary" onClick={async () => { await api(`/api/admin/packages/${id}/archive`, { method: "POST", body: JSON.stringify({ restore: Boolean(row.archivedAt) }) }); toast("Package archive state updated."); }}>{row.archivedAt ? "Restore" : "Archive"}</Button>
        </div>
      </Card>
      <FormModal open={open} title="Edit package" size="complex" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save package">
        <Field label="Name"><Input name="name" defaultValue={row.name} /></Field>
        <Field label="Description"><Textarea name="description" defaultValue={row.description} /></Field>
        <Field label="Price"><CurrencyInput name="basePrice" type="number" defaultValue={row.basePrice} /></Field>
        <Field label="GST rate"><Input name="gstRate" type="number" defaultValue={row.gstRate} /></Field>
        <Field label="Publication">
          <Select name="publicationStatus" defaultValue={row.publicationStatus}>
            <option value="draft">draft</option>
            <option value="published">published</option>
            <option value="archived">archived</option>
          </Select>
        </Field>
        <label className="flex gap-2 text-sm"><input name="homepageVisible" type="checkbox" defaultChecked={row.homepageVisible} /> Homepage visible</label>
        <label className="flex gap-2 text-sm"><input name="featured" type="checkbox" defaultChecked={row.featured} /> Featured</label>
        <Field label="Turnaround days"><Input name="turnaroundDays" type="number" defaultValue={row.turnaroundDays} /></Field>
        <Field label="Revisions included"><Input name="revisionsIncluded" type="number" defaultValue={row.revisionsIncluded} /></Field>
        <Field label="Task allowance"><Input name="taskAllowance" type="number" defaultValue={row.taskAllowance} /></Field>
        <Field label="Order allowance"><Input name="orderAllowance" type="number" defaultValue={row.orderAllowance} /></Field>
        <Field label="Deliverables"><Textarea name="deliverables" defaultValue={(row.deliverables || []).map((line: any) => line.text).join("\n")} /></Field>
      </FormModal>
    </section>
  );
}
