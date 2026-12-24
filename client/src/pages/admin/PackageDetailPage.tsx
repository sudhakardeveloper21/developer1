import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../api";
import { workspaceBase } from "../../utils/workspace";
import { Button, Card, CurrencyInput, ErrorState, Field, Input, LoadingState, PageHeader, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";
import { useToast } from "../../components/Toast";

export function PackageDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const query = useQuery({ queryKey: ["package", id], queryFn: () => api<any>(`/api/admin/packages/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const templates = row.orderTemplates || [];

  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/packages/${id}`, {
      method: "POST",
      body: JSON.stringify({
        name: form.get("name"),
        description: form.get("description"),
        basePrice: Number(form.get("basePrice")),
        promotionalPrice: Number(form.get("promotionalPrice") || 0),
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

  async function saveTemplate(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    const payload = {
      name: form.get("name"),
      description: form.get("description"),
      quantity: Number(form.get("quantity") || 1),
      deliverableRequirements: form.get("deliverableRequirements"),
      turnaroundDays: Number(form.get("turnaroundDays") || 0),
      isActive: form.get("isActive") === "on",
    };
    if (editing) await api(`/api/admin/packages/${id}/order-templates/${editing.id}`, { method: "POST", body: JSON.stringify(payload) });
    else await api(`/api/admin/packages/${id}/order-templates`, { method: "POST", body: JSON.stringify(payload) });
    toast(editing ? "Package order template updated." : "Package order template added.");
    setTemplateOpen(false);
    setEditing(null);
    await queryClient.invalidateQueries({ queryKey: ["package", id] });
  }

  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.name} description="Catalogue edits do not change agreed subscription prices." actions={<Button onClick={() => setOpen(true)}>Edit package</Button>} />
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={row.publicationStatus} />
          <StatusBadge value={row.service?.name} />
          <StatusBadge value={row.billingType} />
        </div>
        <p className="mt-3 text-sm text-[#5B6778]">{row.description}</p>
        <p className="mt-3 text-sm tabular">{formatINR(row.basePrice)} · GST {Number(row.gstRate || 0)}%{Number(row.promotionalPrice || 0) > 0 ? ` · Promo ${formatINR(row.promotionalPrice)}` : ""}</p>
        <p className="mt-1 text-sm text-[#5B6778]">Admin can change this price. The public website still hides package prices.</p>
        <p className="mt-2 text-sm text-[#5B6778]">{row._count?.orders || 0} client orders generated from this package</p>
        <ul className="mt-3 space-y-1 text-sm text-[#5B6778]">{(row.deliverables || []).map((line: any) => <li key={line.id || line.text}>{line.text}</li>)}</ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={async () => { await api(`/api/admin/packages/${id}/duplicate`, { method: "POST", body: "{}" }); toast("Unpublished copy created."); }}>Duplicate as unpublished</Button>
          <Button type="button" variant="secondary" onClick={async () => { await api(`/api/admin/packages/${id}/archive`, { method: "POST", body: JSON.stringify({ restore: Boolean(row.archivedAt) }) }); toast("Package archive state updated."); await queryClient.invalidateQueries({ queryKey: ["package", id] }); }}>{row.archivedAt ? "Restore" : "Archive"}</Button>
          <Button type="button" variant="danger" onClick={async () => {
            if (!window.confirm(`Delete ${row.name} permanently?`)) return;
            try {
              await api(`/api/admin/packages/${id}/delete`, { method: "POST", body: "{}" });
              toast("Package deleted.");
              navigate(`${workspaceBase()}/packages`);
            } catch (error) {
              toast(error instanceof Error ? error.message : "Delete failed.", "error");
            }
          }}>Delete package</Button>
        </div>
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Package orders</h2>
            <p className="mt-1 text-sm text-[#5B6778]">Add more than one order to this package. Approving a client package creates those orders. Clients can request revisions 2 times only on each order.</p>
          </div>
          <Button onClick={() => { setEditing(null); setTemplateOpen(true); }}>Add order</Button>
        </div>
        <div className="mt-4 space-y-3">
          {templates.length === 0 ? <p className="text-sm text-[#5B6778]">No orders yet. Approval will create one order named after this package. Add more orders here if this package needs them.</p> : templates.map((template: any) => (
            <article key={template.id} className="rounded-xl border border-[#E1DFE2] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{template.name}</h3>
                  <p className="mt-1 text-sm text-[#5B6778]">{template.description || "No description"}</p>
                </div>
                <StatusBadge value={template.isActive ? "active" : "inactive"} />
              </div>
              <p className="mt-3 text-sm text-[#5B6778]">Quantity {template.quantity} · {template.turnaroundDays} working days</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-[#5B6778]">{template.deliverableRequirements || "No deliverable requirements"}</p>
              <div className="mt-3 flex gap-2">
                <Button type="button" variant="secondary" onClick={() => { setEditing(template); setTemplateOpen(true); }}>Edit</Button>
                <Button type="button" variant="danger" onClick={async () => { await api(`/api/admin/packages/${id}/order-templates/${template.id}/remove`, { method: "POST", body: "{}" }); toast("Template removed."); await queryClient.invalidateQueries({ queryKey: ["package", id] }); }}>Remove</Button>
              </div>
            </article>
          ))}
        </div>
      </Card>
      <FormModal open={open} title="Edit package" size="complex" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save package">
        <Field label="Name"><Input name="name" defaultValue={row.name} /></Field>
        <Field label="Description"><Textarea name="description" defaultValue={row.description} /></Field>
        <Field label="Price"><CurrencyInput name="basePrice" type="number" min="0" step="0.01" defaultValue={Number(row.basePrice || 0)} /></Field>
        <Field label="Promotional price" hint="Leave 0 to use the regular price."><CurrencyInput name="promotionalPrice" type="number" min="0" step="0.01" defaultValue={Number(row.promotionalPrice || 0)} /></Field>
        <Field label="GST rate"><Input name="gstRate" type="number" min="0" step="0.01" defaultValue={Number(row.gstRate || 0)} /></Field>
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
      <FormModal open={templateOpen} title={editing ? "Edit package order" : "Add package order"} onClose={() => { setTemplateOpen(false); setEditing(null); }} onSubmit={saveTemplate} submitLabel="Save order">
        <Field label="Order name" required><Input name="name" required defaultValue={editing?.name || ""} /></Field>
        <Field label="Description"><Textarea name="description" defaultValue={editing?.description || ""} /></Field>
        <Field label="Quantity"><Input name="quantity" type="number" defaultValue={editing?.quantity || 1} /></Field>
        <Field label="Deliverable requirements"><Textarea name="deliverableRequirements" defaultValue={editing?.deliverableRequirements || ""} /></Field>
        <Field label="Turnaround days"><Input name="turnaroundDays" type="number" defaultValue={editing?.turnaroundDays || row.turnaroundDays || 0} /></Field>
        <label className="flex gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={editing ? editing.isActive : true} /> Active</label>
      </FormModal>
    </section>
  );
}
