import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

export function ServicesPage() {
  const query = useQuery({ queryKey: ["public-services"], queryFn: () => api<{ rows: any[] }>("/api/public/services") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <main className="mx-auto min-h-screen w-[min(1100px,92%)] py-10">
      <Link to="/" className="text-sm font-semibold text-[#163C6D]">Content Club</Link>
      <h1 className="mt-4 text-4xl font-semibold text-[#163C6D]">Services</h1>
      <div className="mt-8 grid gap-6">
        {(query.data?.rows || []).map((service) => (
          <article key={service.slug} className="rounded-3xl bg-white p-6">
            <h2 className="text-2xl font-semibold text-[#163C6D]">{service.name}</h2>
            <p className="mt-2 text-sm text-[#475569]">{service.description}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {(service.packages || []).map((pkg: any) => (
                <li key={pkg.slug}><Link className="font-semibold text-[#163C6D]" to={`/packages/${pkg.slug}`}>{pkg.name}</Link></li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}

export function PackagePublicPage() {
  const { slug } = useParams();
  const query = useQuery({ queryKey: ["public-package", slug], queryFn: () => api<{ row: any }>(`/api/public/packages/${slug}`), enabled: Boolean(slug) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  return (
    <main className="mx-auto min-h-screen w-[min(800px,92%)] py-10">
      <Link to="/services" className="text-sm font-semibold text-[#163C6D]">All services</Link>
      <h1 className="mt-4 text-4xl font-semibold text-[#163C6D]">{row.name}</h1>
      <p className="mt-3 text-[#475569]">{row.description}</p>
      <p className="mt-4 text-3xl font-semibold text-[#163C6D]">₹{Number(row.basePrice).toLocaleString("en-IN")}</p>
      <ul className="mt-6 list-disc pl-5 text-sm">{(row.deliverables || []).map((line: any) => <li key={line.id}>{line.text}</li>)}</ul>
      <Link to="/" className="mt-8 inline-block rounded-full bg-[#163C6D] px-5 py-3 text-sm font-semibold text-white">Request this package</Link>
    </main>
  );
}
