import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function ClientExplorePage() {
  const query = useQuery({ queryKey: ["client-catalog"], queryFn: () => api<{ packages: any[] }>("/api/client/catalog") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <section>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Explore services</h1>
      <p className="mt-2 text-sm text-[#475569]">Published packages from the live catalogue. Request a new package through your account manager. No online payment is taken here.</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {(query.data?.packages || []).map((pkg) => (
          <article key={pkg.slug} className="rounded-3xl bg-white p-6">
            <h2 className="text-xl font-semibold text-[#163C6D]">{pkg.name}</h2>
            <p className="mt-2 text-sm text-[#475569]">{pkg.description}</p>
            <p className="mt-4 text-2xl font-semibold">{pkg.price > 0 ? `₹${Number(pkg.price).toLocaleString("en-IN")}` : "Price on request"}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ClientSettingsPage() {
  const query = useQuery({ queryKey: ["client-settings"], queryFn: () => api<any>("/api/client/settings") });
  const [message, setMessage] = useState("");
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/client/profile", {
        method: "POST",
        body: JSON.stringify({
          companyName: form.get("companyName"),
          industry: form.get("industry"),
          website: form.get("website"),
          city: form.get("city"),
          gstNumber: form.get("gstNumber"),
          whatsapp: form.get("whatsapp"),
          billingAddress: form.get("billingAddress"),
        }),
      });
      setMessage("Business details updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed.");
    }
  }

  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">Settings</h1>
      <p className="mt-2 text-sm text-[#475569]">{query.data?.email} · unread notifications: {query.data?.notifications}</p>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      <input name="companyName" defaultValue={query.data?.companyName} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <input name="industry" defaultValue={query.data?.industry} placeholder="Industry" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="website" defaultValue={query.data?.website} placeholder="Website" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="city" defaultValue={query.data?.city} placeholder="City" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="gstNumber" defaultValue={query.data?.gstNumber} placeholder="GST number" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="whatsapp" defaultValue={query.data?.whatsapp} placeholder="WhatsApp" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <textarea name="billingAddress" defaultValue={query.data?.billingAddress} placeholder="Billing address" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save settings</button>
    </form>
  );
}

export function ClientSupportPage() {
  const query = useQuery({ queryKey: ["client-support"], queryFn: () => api<any>("/api/client/support") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <section className="rounded-3xl bg-white p-6">
      <h1 className="text-3xl font-semibold text-[#163C6D]">Support</h1>
      <p className="mt-3 text-sm text-[#475569]">{query.data?.message}</p>
      <p className="mt-4 text-sm">Studio: {query.data?.organization}</p>
      <p className="text-sm">Email: {query.data?.contactEmail || "Ask your account manager"}</p>
      <p className="text-sm">Phone: {query.data?.contactPhone || "Ask your account manager"}</p>
    </section>
  );
}
