import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { formatINR } from "../../lib/format";

export function ClientExplorePage() {
  const query = useQuery({ queryKey: ["client-catalog"], queryFn: () => api<{ packages: any[] }>("/api/client/catalog") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <section>
      <PageHeader title="Explore services" description="Published packages from the live catalogue. Request a new package through your account manager. No online payment is taken here." />
      <div className="grid gap-4 lg:grid-cols-3">
        {(query.data?.packages || []).map((pkg) => (
          <Card key={pkg.slug}>
            <h2 className="text-lg font-semibold">{pkg.name}</h2>
            <p className="mt-2 text-sm text-[#475569]">{pkg.description}</p>
            <p className="mt-4 text-2xl font-semibold tabular">{pkg.price > 0 ? formatINR(pkg.price) : "Price on request"}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function ClientSettingsPage() {
  const query = useQuery({ queryKey: ["client-settings"], queryFn: () => api<any>("/api/client/settings") });
  const [open, setOpen] = useState(false);
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;

  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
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
    setOpen(false);
    await query.refetch();
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Settings" description={`${query.data?.email} · unread notifications: ${query.data?.notifications}`} />
      <Card>
        <h2 className="text-sm font-semibold">Business information</h2>
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div><dt className="text-xs uppercase text-[#64748B]">Business name</dt><dd>{query.data?.companyName}</dd></div>
          <div><dt className="text-xs uppercase text-[#64748B]">Industry</dt><dd>{query.data?.industry || "—"}</dd></div>
          <div><dt className="text-xs uppercase text-[#64748B]">City</dt><dd>{query.data?.city || "—"}</dd></div>
          <div><dt className="text-xs uppercase text-[#64748B]">GST number</dt><dd>{query.data?.gstNumber || "—"}</dd></div>
        </dl>
        <Button className="mt-4" variant="secondary" onClick={() => setOpen(true)}>Edit business details</Button>
      </Card>
      <FormModal open={open} title="Edit business details" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save settings">
        <Field label="Business name"><Input name="companyName" defaultValue={query.data?.companyName} /></Field>
        <Field label="Industry"><Input name="industry" defaultValue={query.data?.industry} placeholder="Industry" /></Field>
        <Field label="Website"><Input name="website" defaultValue={query.data?.website} placeholder="Website" /></Field>
        <Field label="City"><Input name="city" defaultValue={query.data?.city} placeholder="City" /></Field>
        <Field label="GST number"><Input name="gstNumber" defaultValue={query.data?.gstNumber} placeholder="GST number" /></Field>
        <Field label="WhatsApp"><Input name="whatsapp" defaultValue={query.data?.whatsapp} placeholder="WhatsApp" /></Field>
        <Field label="Billing address"><Textarea name="billingAddress" defaultValue={query.data?.billingAddress} placeholder="Billing address" /></Field>
      </FormModal>
    </section>
  );
}

export function ClientSupportPage() {
  const query = useQuery({ queryKey: ["client-support"], queryFn: () => api<any>("/api/client/support") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <Card>
      <PageHeader title="Help" description={query.data?.message} />
      <p className="text-sm">Studio: Content Club by Urban Nexus</p>
      <p className="text-sm">Email: {query.data?.contactEmail || "Support email will appear here once it is set."}</p>
      <p className="text-sm">WhatsApp: {query.data?.whatsapp || query.data?.contactPhone || "WhatsApp number will appear here once it is set."}</p>
      {query.data?.whatsapp || query.data?.contactPhone ? <a className="mt-4 inline-flex rounded-lg bg-[#163C6D] px-4 py-2 text-sm font-semibold text-white" href={`https://wa.me/${String(query.data.whatsapp || query.data.contactPhone).replace(/\D/g, "")}`}>Message on WhatsApp</a> : null}
    </Card>
  );
}
