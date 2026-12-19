import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useSession } from "../../hooks/useSession";

type CatalogPackage = {
  slug: string;
  name: string;
  badge: string;
  description: string;
  price: number;
  gst: number;
  isBundle: boolean;
  enquiryOnly?: boolean;
  serviceSlug: string;
  deliverables: string[];
  ctaText: string;
  compareAtPrice?: number | null;
};

const HOW_IT_WORKS = [
  { step: "01", title: "Choose a package", body: "Select a published package. Prices and GST come from the live catalogue." },
  { step: "02", title: "Send a request", body: "Share your business details. Our team reviews the request and contacts you." },
  { step: "03", title: "Activate and brief", body: "After approval, activate your account and submit one brief." },
  { step: "04", title: "Track and approve", body: "Follow production, review deliverables and download released files." },
];

export function HomePage() {
  const [packages, setPackages] = useState<CatalogPackage[]>([]);
  const [selected, setSelected] = useState<CatalogPackage | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<"shoots" | "subs" | "agents">("shoots");
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const session = useSession();

  useEffect(() => {
    if (session.data?.portal) navigate(session.data.portal, { replace: true });
  }, [session.data, navigate]);

  useEffect(() => {
    api<{ packages: CatalogPackage[] }>("/api/public/catalog")
      .then((data) => setPackages(data.packages))
      .catch((error: Error) => setMessage(error.message));
  }, []);

  const shoots = packages.filter((pkg) => pkg.serviceSlug === "ai-brand-shoots" && !pkg.isBundle);
  const subscriptions = packages.filter((pkg) => pkg.serviceSlug === "creative-subscriptions" && !pkg.isBundle);
  const agents = packages.filter((pkg) => pkg.serviceSlug === "ai-agent-setups" && !pkg.isBundle);
  const bundles = packages.filter((pkg) => pkg.isBundle);
  const spark = useMemo(() => shoots.find((pkg) => pkg.slug === "spark") || shoots[0], [shoots]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ id: string }>("/api/public/subscription-requests", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          company: form.get("company"),
          industry: form.get("industry"),
          website: form.get("website"),
          packageSlug: selected.slug,
          message: form.get("message"),
          consent: form.get("consent") === "on",
          companyUrl: form.get("companyUrl"),
        }),
      });
      navigate(`/request-received/${result.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  function cards(rows: CatalogPackage[]) {
    if (rows.length === 0) {
      return <p className="mt-6 text-sm text-[#475569]">No published packages are available in this category yet.</p>;
    }
    return (
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {rows.map((pkg) => (
          <article key={pkg.slug} className="flex h-full flex-col rounded-3xl bg-white p-7">
            {pkg.badge ? <span className="w-fit rounded-full bg-[#DCE5F5] px-3 py-1 text-xs font-semibold text-[#163C6D]">{pkg.badge}</span> : null}
            <h3 className="mt-4 text-2xl font-semibold text-[#163C6D]">{pkg.name}</h3>
            {pkg.enquiryOnly || pkg.price <= 0 ? (
              <p className="mt-3 text-sm text-[#475569]">{pkg.serviceSlug === "ai-agent-setups" ? "Setup price is not in the approved catalog." : "Standalone price is not in the approved catalog."}</p>
            ) : (
              <>
                <p className="mt-2 text-4xl font-semibold text-[#163C6D]">₹{pkg.price.toLocaleString("en-IN")}</p>
                <p className="text-sm text-[#475569]">excl. GST ₹{pkg.gst.toLocaleString("en-IN")}</p>
              </>
            )}
            <p className="mt-3 text-sm text-[#475569]">{pkg.description}</p>
            <ul className="mt-4 flex-1 list-disc pl-5 text-sm text-[#475569]">{pkg.deliverables.map((item) => <li key={item}>{item}</li>)}</ul>
            <button className="mt-6 w-full rounded-full bg-[#163C6D] py-3 text-sm font-semibold text-white" onClick={() => setSelected(pkg)}>{pkg.ctaText || `Choose ${pkg.name}`}</button>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6EDED] text-[#172334]">
      <header className="sticky top-0 z-40 bg-[#163C6D] text-white">
        <div className="mx-auto flex h-20 w-[min(1440px,90%)] items-center justify-between">
          <a href="/" className="leading-tight">
            <span className="block text-lg font-semibold">Content Club</span>
            <span className="block text-[11px] uppercase tracking-[0.14em] text-[#6E95D1]">by Urban Nexus</span>
          </a>
          <nav className="hidden items-center gap-7 text-sm font-medium lg:flex">
            <a href="#packages">Packages</a>
            <a href="#bundles">Bundles</a>
            <a href="#process">How it works</a>
            <Link to="/login/otp">My orders</Link>
            <a href="#packages" className="rounded-full bg-white px-5 py-2.5 font-semibold text-[#163C6D]">Start an order</a>
          </nav>
          <button type="button" className="lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menu">Menu</button>
        </div>
        {menu ? (
          <nav className="space-y-2 px-5 pb-4 text-sm lg:hidden">
            <a className="block" href="#packages" onClick={() => setMenu(false)}>Packages</a>
            <a className="block" href="#bundles" onClick={() => setMenu(false)}>Bundles</a>
            <a className="block" href="#process" onClick={() => setMenu(false)}>How it works</a>
            <Link className="block" to="/login/otp">My orders</Link>
          </nav>
        ) : null}
      </header>
      <main className="mx-auto w-[min(1440px,90%)] py-10 md:py-16">
        {message ? <p className="mb-6 rounded-xl bg-white px-4 py-3 text-sm">{message}</p> : null}
        <section className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E95D1]">AI runs fast. Humans run deep.</p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-tight text-[#163C6D] md:text-6xl">Brand shoots, creatives and AI agents at a fixed price.</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569] md:text-lg">Pick a package, fill one brief, track every step online. Made in Visakhapatnam by the Urban Nexus team.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {spark ? (
                <button type="button" className="rounded-full bg-[#163C6D] px-6 py-3.5 text-sm font-semibold text-white" onClick={() => setSelected(spark)}>
                  Start with {spark.name} · ₹{spark.price.toLocaleString("en-IN")}
                </button>
              ) : null}
              <a href="#packages" className="rounded-full border border-[#163C6D]/20 bg-white px-6 py-3.5 text-sm font-semibold text-[#163C6D]">See all packages</a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { title: "Sample AI product shot", palette: "from-[#163C6D] to-[#6E95D1]" },
              { title: "Sample 15s reel frame", palette: "from-[#0f2d52] to-[#6E95D1]" },
              { title: "Sample carousel layout", palette: "from-[#F6EDED] to-white" },
              { title: "Sample brand film still", palette: "from-slate-200 to-[#163C6D]" },
            ].map((sample) => (
              <figure key={sample.title} className={`flex min-h-[140px] flex-col justify-end rounded-2xl bg-gradient-to-br ${sample.palette} p-4 md:min-h-[180px]`}>
                <figcaption className="text-sm font-semibold text-[#163C6D]">{sample.title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section id="packages" className="pt-20 md:pt-28">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <h2 className="text-3xl font-semibold text-[#163C6D] md:text-5xl">Packages</h2>
            <div className="flex flex-wrap gap-2">
              {([["shoots", "AI Brand Shoots"], ["subs", "Creative subscriptions"], ["agents", "AI agent setups"]] as const).map(([key, label]) => (
                <button key={key} type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${line === key ? "bg-[#163C6D] text-white" : "bg-white text-[#163C6D]"}`} onClick={() => setLine(key)}>{label}</button>
              ))}
            </div>
          </div>
          {line === "shoots" ? <p className="mt-4 max-w-3xl text-[#475569]">Product images and short videos made with Claude and Higgsfield, finished by our designers. No studio, no models.</p> : null}
          {cards(line === "shoots" ? shoots : line === "subs" ? subscriptions : agents)}
          <p className="mt-6 text-sm text-[#475569]">All prices exclude 18% GST.</p>
        </section>
        <section id="bundles" className="pt-20 md:pt-28">
          <h2 className="text-3xl font-semibold text-[#163C6D]">Bundles</h2>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {bundles.map((pkg, index) => (
              <article key={pkg.slug} className={`rounded-3xl p-7 ${index === 0 ? "bg-[#163C6D] text-white" : "bg-white text-[#172334]"}`}>
                <h3 className="text-2xl font-semibold">{pkg.name}</h3>
                <p className={`mt-3 text-sm ${index === 0 ? "text-blue-100" : "text-[#475569]"}`}>{pkg.description}</p>
                <p className="mt-6 text-3xl font-semibold">₹{pkg.price.toLocaleString("en-IN")}</p>
                {pkg.compareAtPrice ? <p className="text-sm line-through opacity-70">₹{pkg.compareAtPrice.toLocaleString("en-IN")}</p> : null}
                <button type="button" className={`mt-6 w-full rounded-full py-3 text-sm font-semibold ${index === 0 ? "bg-white text-[#163C6D]" : "bg-[#163C6D] text-white"}`} onClick={() => setSelected(pkg)}>Choose bundle</button>
              </article>
            ))}
          </div>
        </section>
        <section id="process" className="pt-20 md:pt-28">
          <div className="grid gap-4 md:grid-cols-4">
            {HOW_IT_WORKS.map((step) => (
              <article key={step.step} className="rounded-3xl bg-white p-6">
                <p className="text-3xl font-semibold text-[#163C6D]">{step.step}</p>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-[#475569]">{step.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-xs text-[#475569]">Submit a subscription request. Our team confirms the package and contacts you. No online payment is taken on this page.</p>
        </section>
      </main>
      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B1935]/50 p-4 sm:items-center">
          <form className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 md:p-8" onSubmit={submit}>
            <input name="companyUrl" className="hidden" tabIndex={-1} autoComplete="off" />
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-2xl font-semibold text-[#163C6D]">Subscription request</h2>
              <button type="button" className="text-sm font-semibold text-[#163C6D]" onClick={() => setSelected(null)}>Close</button>
            </div>
            <label className="mt-4 block text-sm font-medium">Package
              <select className="mt-1 w-full rounded-xl border px-3 py-2" value={selected.slug} onChange={(event) => setSelected(packages.find((pkg) => pkg.slug === event.target.value) || selected)}>
                {packages.map((pkg) => <option key={pkg.slug} value={pkg.slug}>{pkg.name} — {pkg.price > 0 ? `₹${pkg.price.toLocaleString("en-IN")}` : "Enquiry"}</option>)}
              </select>
            </label>
            <p className="mt-3 text-sm">{selected.name} · {selected.price > 0 ? `₹${selected.price.toLocaleString("en-IN")} + GST ₹${selected.gst.toLocaleString("en-IN")}` : "Price confirmed after review"}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input name="name" required placeholder="Name" className="rounded-xl border px-3 py-2" />
              <input name="email" type="email" required placeholder="Email" className="rounded-xl border px-3 py-2" />
              <input name="phone" placeholder="Phone" className="rounded-xl border px-3 py-2" />
              <input name="company" required placeholder="Business name" className="rounded-xl border px-3 py-2" />
              <input name="industry" placeholder="Business industry" className="rounded-xl border px-3 py-2" />
              <input name="website" placeholder="Business website (optional)" className="rounded-xl border px-3 py-2" />
            </div>
            <textarea name="message" placeholder="Additional requirements" className="mt-3 w-full rounded-xl border px-3 py-2" />
            <label className="mt-3 flex items-start gap-2 text-sm text-[#475569]"><input name="consent" type="checkbox" required /> I agree to be contacted about this subscription request. No payment is taken now.</label>
            <p className="mt-2 text-xs text-[#475569]">The price, GST and deliverables come from the current catalogue. A price typed in the browser is ignored.</p>
            <button disabled={busy} className="mt-4 rounded-full bg-[#163C6D] px-6 py-3 text-sm font-semibold text-white">{busy ? "Submitting..." : "Submit Subscription Request"}</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
