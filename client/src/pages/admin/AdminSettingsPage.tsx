import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader } from "../../components/ui";
import { FormModal } from "../../components/FormModal";

export function AdminSettingsPage() {
  const query = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<any>("/api/admin/settings") });
  const sessions = useQuery({ queryKey: ["auth-sessions"], queryFn: () => api<{ rows: Array<{ id: string; current: boolean; expiresAt: string }> }>("/api/auth/sessions") });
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
      <Card>
        <h2 className="text-sm font-semibold">Account security</h2>
        <p className="mt-2 text-sm text-[#475569]">Review active sessions and, for the protected administrator, the security audit.</p>
        <div className="mt-4 flex gap-3">
          <a className="text-sm font-medium text-[#163C6D]" href="/admin/security">Open security administration</a>
        </div>
        <ul className="mt-4 space-y-2 text-sm">
          {(sessions.data?.rows || []).map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3">
              <span>{row.current ? "This session" : `Session ${row.id}`} · expires {row.expiresAt}</span>
              {row.current ? null : <Button variant="secondary" onClick={() => void api("/api/auth/sessions/revoke", { method: "POST", body: JSON.stringify({ id: row.id }) }).then(() => sessions.refetch())}>Revoke</Button>}
            </li>
          ))}
        </ul>
      </Card>
      <FormModal open={open} title="Edit organization settings" onClose={() => setOpen(false)} onSubmit={save}>
        <Field label="Contact email"><Input name="contactEmail" defaultValue={organization?.contactEmail} placeholder="Contact email" /></Field>
        <Field label="Contact phone"><Input name="contactPhone" defaultValue={organization?.contactPhone} placeholder="Contact phone" /></Field>
      </FormModal>
    </section>
  );
}
