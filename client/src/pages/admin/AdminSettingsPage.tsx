import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Button, Card, ErrorState, Field, Input, LoadingState, Modal, PageHeader, PasswordInput } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useSession } from "../../hooks/useSession";
import { useToast } from "../../components/Toast";

export function AdminSettingsPage() {
  const query = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<any>("/api/admin/settings") });
  const sessions = useQuery({ queryKey: ["auth-sessions"], queryFn: () => api<{ rows: Array<{ id: string; current: boolean; expiresAt: string }> }>("/api/auth/sessions") });
  const session = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableError, setDisableError] = useState("");
  if (query.isLoading || session.isLoading) return <LoadingState />;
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

  async function disableAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setDisableError("");
    try {
      await api("/api/auth/mfa/disable", {
        method: "POST",
        body: JSON.stringify({ password: form.get("password"), code: form.get("code") }),
      });
      toast("Authentication disabled.");
      setDisableOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      await session.refetch();
    } catch (err) {
      setDisableError(err instanceof Error ? err.message : "Unable to disable authentication.");
    }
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
        <p className="mt-2 text-sm text-[#475569]">
          {session.data?.mfaEnabled ? "Authenticator authentication is on for this administrator account." : "Authenticator authentication is off for this administrator account."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {session.data?.mfaEnabled ? (
            <Button variant="danger" onClick={() => { setDisableError(""); setDisableOpen(true); }}>Disable authentication</Button>
          ) : (
            <Button onClick={() => { window.location.href = "/mfa/setup"; }}>Enable authentication</Button>
          )}
          <Link className="inline-flex min-h-10 items-center rounded-lg border border-[#E1DFE2] bg-white px-3.5 text-sm font-medium text-[#101D30]" to="/admin/security">Open security administration</Link>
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
      <Modal open={disableOpen} title="Disable authentication" description="Enter your current password and authenticator code to turn authentication off." onClose={() => setDisableOpen(false)} size="small">
        <form className="space-y-4" onSubmit={disableAuthentication}>
          {disableError ? <p className="text-sm text-[#DC2626]">{disableError}</p> : null}
          <Field label="Current password" required><PasswordInput name="password" required autoComplete="current-password" /></Field>
          <Field label="Authenticator or recovery code" required><Input name="code" required placeholder="Code" autoComplete="one-time-code" /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDisableOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Disable authentication</Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
