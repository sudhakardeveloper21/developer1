import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { workspaceBase } from "../../utils/workspace";
import { useLookup } from "../../hooks/useLookup";
import { Button, CurrencyInput, EmptyState, ErrorState, Field, Input, LoadingState, PageHeader, SearchSelect, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";
import { PackageCard } from "../../components/PackageCard";

function PackageDeleteButton({ slug, name }: { slug: string; name: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="text-sm font-medium text-[#DC2626] disabled:opacity-60"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(`Delete ${name} permanently?`)) return;
        setBusy(true);
        try {
          await api(`/api/admin/packages/${slug}/delete`, { method: "POST", body: "{}" });
          toast("Package deleted.");
          await queryClient.invalidateQueries({ queryKey: ["/api/admin/packages"] });
        } catch (error) {
          toast(error instanceof Error ? error.message : "Delete failed.", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Deleting..." : "Delete"}
    </button>
  );
}

export function AdminPackagesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const services = useLookup("/api/admin/services", (row) => row.slug ? { value: String(row.slug), label: String(row.name || row.slug) } : null);
  const packages = useQuery({ queryKey: ["/api/admin/packages"], queryFn: () => api<{ rows: any[] }>("/api/admin/packages") });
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

  if (packages.isLoading) return <LoadingState />;
  if (packages.error) return <ErrorState message={(packages.error as Error).message} />;
  const rows = packages.data?.rows || [];

  return (
    <section className="space-y-6">
      <PageHeader title="Packages" description="Catalogue packages and the order templates that generate client work after approval. Prices stay hidden on the public website." actions={<Button onClick={() => setOpen(true)}>Create Package</Button>} />
      <FormModal open={open} title="Create package" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create draft package">
        <SearchSelect name="serviceSlug" label="Service" required options={services.options} placeholder="Search services" />
        <Field label="Package name" required><Input name="name" required placeholder="Package name" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Description" /></Field>
        <Field label="Price" required><CurrencyInput name="basePrice" type="number" required placeholder="Price" /></Field>
      </FormModal>
      {rows.length === 0 ? <EmptyState title="No packages yet" message="Create a package, then add the orders it should generate." /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((pkg) => <PackageCard key={pkg.slug} pkg={pkg} href={`${workspaceBase()}/packages/${pkg.slug}`} showPrice actions={<PackageDeleteButton slug={pkg.slug} name={pkg.name} />} />)}
        </div>
      )}
    </section>
  );
}
