import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader } from "../../components/ui";
import { FormModal } from "../../components/FormModal";

export function AdminSettingsPage() {
  const query = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<any>("/api/admin/settings") });
  const [open, setOpen] = useState(false);
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const organization = query.data.organization;

  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify({ contactEmail: form.get("contactEmail"), contactPhone: form.get("contactPhone") }),
    });
    setOpen(false);
    await query.refetch();
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Settings" description={`${organization?.name || ""} · Storefront role: ${organization?.storefrontRole || "none"}`} />
      <Card>
        <h2 className="text-sm font-semibold">Organization contact</h2>
        <dl className="mt-4 grid gap-3 text-sm">
          <div><dt className="text-xs uppercase text-[#64748B]">Contact email</dt><dd>{organization?.contactEmail || "—"}</dd></div>
          <div><dt className="text-xs uppercase text-[#64748B]">Contact phone</dt><dd>{organization?.contactPhone || "—"}</dd></div>
        </dl>
        <Button className="mt-4" variant="secondary" onClick={() => setOpen(true)}>Edit organization settings</Button>
      </Card>
      <FormModal open={open} title="Edit organization settings" onClose={() => setOpen(false)} onSubmit={save}>
        <Field label="Contact email"><Input name="contactEmail" defaultValue={organization?.contactEmail} placeholder="Contact email" /></Field>
        <Field label="Contact phone"><Input name="contactPhone" defaultValue={organization?.contactPhone} placeholder="Contact phone" /></Field>
      </FormModal>
    </section>
  );
}
