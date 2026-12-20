import { FormEvent, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiUpload } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { Button, Field, Input, MultiFileUploader, PageHeader, SearchSelect, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";

export function ClientOrdersPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const packages = useQuery({ queryKey: ["client-packages"], queryFn: () => api<{ rows: any[] }>("/api/client/packages") });
  const [open, setOpen] = useState(params.get("new") === "1");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | undefined>();
  const packageOptions = (packages.data?.rows || []).map((row) => ({ value: row.publicId, label: row.packageSnapshotName || row.package?.name || row.publicId, hint: row.publicId }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    files.forEach((file) => form.append("files", file));
    setProgress(0);
    await apiUpload("/api/client/orders", form, setProgress);
    toast("Order request submitted for admin review. No payment was taken.");
    setFiles([]);
    setProgress(undefined);
    setOpen(false);
    if (params.get("new") === "1") {
      params.delete("new");
      setParams(params, { replace: true });
    }
    await queryClient.invalidateQueries({ queryKey: ["/api/client/orders"] });
  }

  function closeModal() {
    setOpen(false);
    if (params.get("new") === "1") {
      params.delete("new");
      setParams(params, { replace: true });
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader title="My Orders" description="Create work against your assigned package." actions={<Button onClick={() => setOpen(true)}>Add Order</Button>} />
      <FormModal open={open} title="Add order" size="complex" onClose={closeModal} onSubmit={submit} submitLabel="Submit order request">
        <SearchSelect name="subscriptionId" label="Assigned package" required options={packageOptions} placeholder="Search packages" />
        <Field label="Order title" required><Input name="title" required placeholder="Order title" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Describe the order" /></Field>
        <Field label="Business requirements"><Textarea name="requirements" placeholder="Business requirements" /></Field>
        <Field label="Reference information"><Textarea name="referenceLinks" placeholder="Reference links or notes" /></Field>
        <Field label="Expected deadline"><Input name="expectedDeliveryDate" type="date" /></Field>
        <MultiFileUploader files={files} onChange={setFiles} progress={progress} />
      </FormModal>
      <ResourceListPage nested title="Order records" endpoint="/api/client/orders" detailBase="/client/orders" columns={[{ key: "publicId", label: "Order" }, { key: "title", label: "Title" }, { key: "workflowStage", label: "Stage", status: true }]} />
    </section>
  );
}
