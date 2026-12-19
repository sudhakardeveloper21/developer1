import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function AdminSettingsPage() {
  const query = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<any>("/api/admin/settings") });
  const [message, setMessage] = useState("");
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const organization = query.data.organization;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify({ contactEmail: form.get("contactEmail"), contactPhone: form.get("contactPhone") }),
    });
    setMessage("Settings saved.");
  }

  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Settings</h1>
      <p className="mt-2 text-sm">{organization?.name}</p>
      <p className="mt-1 text-sm text-[#475569]">Storefront role: {organization?.storefrontRole || "none"}</p>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      <input name="contactEmail" defaultValue={organization?.contactEmail} placeholder="Contact email" className="mt-4 w-full rounded-xl border px-3 py-2" />
      <input name="contactPhone" defaultValue={organization?.contactPhone} placeholder="Contact phone" className="mt-4 w-full rounded-xl border px-3 py-2" />
      <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save settings</button>
    </form>
  );
}
