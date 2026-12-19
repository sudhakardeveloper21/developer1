import { FormEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";

export function AdminPackagesPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/packages", {
        method: "POST",
        body: JSON.stringify({
          serviceSlug: form.get("serviceSlug"),
          name: form.get("name"),
          description: form.get("description"),
          basePrice: Number(form.get("basePrice")),
        }),
      });
      setMessage("Package created as draft.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/packages"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }

  return (
    <section className="space-y-6">
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create package</h2>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <input name="serviceSlug" required placeholder="Service slug" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="name" required placeholder="Package name" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="description" placeholder="Description" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="basePrice" type="number" required placeholder="Price" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create draft package</button>
      </form>
      <ResourceListPage title="Packages" endpoint="/api/admin/packages" detailBase={`${workspaceBase()}/packages`} idKey="slug" columns={[{ key: "slug", label: "Slug" }, { key: "name", label: "Name" }, { key: "basePrice", label: "Price" }, { key: "publicationStatus", label: "Status", status: true }]} />
    </section>
  );
}
