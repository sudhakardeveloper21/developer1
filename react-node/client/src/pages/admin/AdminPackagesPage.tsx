import { FormEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";
import { useLookup } from "../../hooks/useLookup";
import { Button, CurrencyInput, Field, Input, PageHeader, SearchSelect, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";

export function AdminPackagesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const services = useLookup("/api/admin/services", (row) => row.slug ? { value: String(row.slug), label: String(row.name || row.slug) } : null);
  const [open, setOpen] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/packages", {
      method: "POST",
      body: JSON.stringify({
        serviceSlug: form.get("serviceSlug"),
        name: form.get("name"),
        description: form.get("description"),
        basePrice: Number(form.get("basePrice")),
      }),
    });
    toast("Package created as draft.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/packages"] });
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Packages" description="Create and publish catalogue packages." actions={<Button onClick={() => setOpen(true)}>Create Package</Button>} />
      <FormModal open={open} title="Create package" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create draft package">
        <SearchSelect name="serviceSlug" label="Service" required options={services.options} placeholder="Search services" />
        <Field label="Package name" required><Input name="name" required placeholder="Package name" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Description" /></Field>
        <Field label="Price" required><CurrencyInput name="basePrice" type="number" required placeholder="Price" /></Field>
      </FormModal>
      <ResourceListPage nested title="Package records" endpoint="/api/admin/packages" detailBase={`${workspaceBase()}/packages`} idKey="slug" columns={[{ key: "name", label: "Name" }, { key: "slug", label: "Slug" }, { key: "basePrice", label: "Price", money: true }, { key: "publicationStatus", label: "Status", status: true }]} />
    </section>
  );
}
