import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useSession } from "../../hooks/useSession";
import { Button, Field, Input, Modal, Select, Textarea } from "../../components/ui";
import { formatINR } from "../../lib/format";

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
  turnaroundDays?: number;
  revisionsIncluded?: number;
};

const HOW_IT_WORKS = [
  { step: "01", title: "Choose a package", body: "Select a published package. Prices and GST come from the live catalogue." },
  { step: "02", title: "Send a request", body: "Share your business details. Our team reviews the request and contacts you." },
  { step: "03", title: "Activate and brief", body: "After approval, activate your account and submit one brief." },
  { step: "04", title: "Track and approve", body: "Follow production, review deliverables and download released files." },
];

const FAQS = [
  { q: "Are shoot prices fixed?", a: "Yes. Spark (₹12,999), Signature (₹34,999) and Campaign (₹74,999) are fixed prices excluding GST, with deliverables and turnaround listed on this page." },
  { q: "Can I pay online today?", a: "Not yet in Content Club V2. Select a package and send an enquiry; our team confirms scope and shares payment instructions offline until Razorpay goes live." },
  { q: "What happens after I enquire?", a: "We create a lead, match you to the right package or bundle, then onboard you into the client workspace for brief, production tracking and approvals." },
  { q: "How do revisions work?", a: "Spark includes one revision round; Signature and Campaign include two. Revision limits are shown on each package card." },
  { q: "What is the optional video add-on?", a: "Add an extra 15-second product video for ₹4,999 (excluding GST) when ordering a brand shoot package." },
  { q: "Do subscriptions and agents have public pricing?", a: "Creative Lite, Creative Growth and the AI agent setups are confirmed on enquiry unless they are priced in your admin catalog. Bundle prices that include them are listed above." },
];

const SAMPLES = [
  { src: "/images/lp/hero-headphones.jpg", title: "Sample AI product shot", alt: "AI product photograph of headphones" },
  { src: "/images/lp/hero-skincare.jpg", title: "Sample lifestyle scene", alt: "AI lifestyle photograph of skincare products" },
  { src: "/images/lp/hero-watch.jpg", title: "Sample brand film still", alt: "AI brand still of a watch" },
  { src: "/images/lp/service-ai.jpg", title: "Sample campaign visual", alt: "AI campaign visual used by Content Club" },
];

export function HomePage() {
  const [packages, setPackages] = useState<CatalogPackage[]>([]);
  const [selected, setSelected] = useState<CatalogPackage | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<"shoots" | "subs" | "agents">("shoots");
  const [menu, setMenu] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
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
      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        {rows.map((pkg) => (
          <article key={pkg.slug} className="flex h-full flex-col rounded-xl border border-[#E2E8F0] bg-white p-6">
            {pkg.badge ? <span className="w-fit rounded-md bg-[#F6EDED] px-2 py-1 text-xs font-semibold text-[#163C6D]">{pkg.badge}</span> : null}
            <h3 className="mt-3 text-xl font-semibold text-[#0F172A]">{pkg.name}</h3>
            {pkg.enquiryOnly || pkg.price <= 0 ? (
              <p className="mt-3 text-sm text-[#475569]">{pkg.serviceSlug === "ai-agent-setups" ? "Setup price is not in the approved catalog." : "Standalone price is not in the approved catalog."}</p>
            ) : (
              <>
                <p className="mt-2 text-3xl font-semibold tabular text-[#163C6D]">{formatINR(pkg.price)}</p>
                <p className="text-sm text-[#475569]">excl. GST {formatINR(pkg.gst)}</p>
              </>
            )}
            <p className="mt-3 text-sm text-[#475569]">{pkg.description}</p>
            <ul className="mt-4 flex-1 space-y-1 text-sm text-[#475569]">{pkg.deliverables.map((item) => <li key={item}>• {item}</li>)}</ul>
            <p className="mt-4 text-xs text-[#64748B]">{pkg.turnaroundDays ? `${pkg.turnaroundDays} working days` : "Turnaround confirmed on enquiry"} · {pkg.revisionsIncluded ?? 0} revision rounds</p>
            <Button className="mt-5 w-full" onClick={() => setSelected(pkg)}>{pkg.ctaText || `Choose ${pkg.name}`}</Button>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 w-[min(1200px,92%)] items-center justify-between">
          <a href="/" className="leading-tight">
            <span className="block text-base font-semibold">Content Club</span>
            <span className="block text-[11px] uppercase tracking-[0.14em] text-[#6E95D1]">by Urban Nexus</span>
          </a>
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#475569] lg:flex">
            <a href="#packages">Packages</a>
            <a href="#bundles">Bundles</a>
            <a href="#process">How it works</a>
            <Link to="/login/otp">My orders</Link>
            <a href="#packages" className="rounded-lg bg-[#163C6D] px-4 py-2 font-semibold text-white">Start an order</a>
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
      <main>
        {message ? <p className="mx-auto mt-4 w-[min(1200px,92%)] rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-sm">{message}</p> : null}
        <section className="mx-auto grid w-[min(1200px,92%)] items-center gap-10 py-12 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E95D1]">AI runs fast. Humans run deep.</p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-tight text-[#0F172A] md:text-6xl">Brand shoots, creatives and AI agents at a fixed price.</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569] md:text-lg">Pick a package, fill one brief, track every step online. Made in Visakhapatnam by the Urban Nexus team.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {spark ? (
                <button type="button" className="rounded-lg bg-[#163C6D] px-5 py-3 text-sm font-semibold text-white" onClick={() => setSelected(spark)}>
                  Start with {spark.name} · ₹{spark.price.toLocaleString("en-IN")}
                </button>
              ) : null}
              <a href="#packages" className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#163C6D]">See all packages</a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {SAMPLES.map((sample) => (
              <figure key={sample.title} className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <img src={sample.src} alt={sample.alt} className="h-36 w-full object-cover md:h-44" />
                <figcaption className="px-3 py-2 text-sm font-medium text-[#0F172A]">{sample.title}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="border-y border-[#E2E8F0] bg-white py-14">
          <div className="mx-auto w-[min(1200px,92%)]">
            <h2 className="text-3xl font-semibold">Creative samples</h2>
            <p className="mt-2 max-w-2xl text-sm text-[#475569]">Approved Content Club sample imagery from the live catalogue presentation.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-4">
              {SAMPLES.map((sample) => (
                <img key={sample.src} src={sample.src} alt={sample.alt} className="h-48 w-full rounded-xl object-cover" />
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-[min(1200px,92%)] py-14">
          <h2 className="text-3xl font-semibold">Service categories</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              ["AI Brand Shoots", "Product images and short videos made with Claude and Higgsfield, finished by our designers."],
              ["Creative Subscriptions", "Ongoing social and campaign creatives. Confirm your plan on enquiry."],
              ["AI Agent Setups", "Marketing and lead agents configured for your stack, scoped on enquiry."],
            ].map(([title, body]) => (
              <article key={title} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <h3 className="text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-[#475569]">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="packages" className="mx-auto w-[min(1200px,92%)] py-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <h2 className="text-3xl font-semibold">Packages</h2>
            <div className="flex flex-wrap gap-2">
              {([["shoots", "AI Brand Shoots"], ["subs", "Creative subscriptions"], ["agents", "AI agent setups"]] as const).map(([key, label]) => (
                <button key={key} type="button" className={`rounded-lg px-4 py-2 text-sm font-semibold ${line === key ? "bg-[#163C6D] text-white" : "border border-[#E2E8F0] bg-white text-[#163C6D]"}`} onClick={() => setLine(key)}>{label}</button>
              ))}
            </div>
          </div>
          {line === "shoots" ? <p className="mt-4 max-w-3xl text-[#475569]">Product images and short videos made with Claude and Higgsfield, finished by our designers. No studio, no models.</p> : null}
          {cards(line === "shoots" ? shoots : line === "subs" ? subscriptions : agents)}
          <p className="mt-6 text-sm text-[#475569]">All prices exclude 18% GST.</p>
        </section>

        <section id="bundles" className="mx-auto w-[min(1200px,92%)] py-14">
          <h2 className="text-3xl font-semibold">Bundles</h2>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {bundles.map((pkg) => (
              <article key={pkg.slug} className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="text-xl font-semibold">{pkg.name}</h3>
                <p className="mt-3 text-sm text-[#475569]">{pkg.description}</p>
                <p className="mt-6 text-3xl font-semibold tabular text-[#163C6D]">{formatINR(pkg.price)}</p>
                {pkg.compareAtPrice ? <p className="text-sm text-[#64748B] line-through">{formatINR(pkg.compareAtPrice)}</p> : null}
                <Button className="mt-6 w-full" onClick={() => setSelected(pkg)}>Choose bundle</Button>
              </article>
            ))}
          </div>
        </section>

        {shoots.length > 0 ? (
          <section className="border-y border-[#E2E8F0] bg-white py-14">
            <div className="mx-auto w-[min(1200px,92%)] overflow-x-auto">
              <h2 className="text-3xl font-semibold">Package comparison</h2>
              <table className="mt-6 min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-3 pr-4 font-medium">Package</th>
                    <th className="py-3 pr-4 font-medium">Price</th>
                    <th className="py-3 pr-4 font-medium">Turnaround</th>
                    <th className="py-3 pr-4 font-medium">Revisions</th>
                    <th className="py-3 font-medium">Deliverables</th>
                  </tr>
                </thead>
                <tbody>
                  {shoots.map((pkg) => (
                    <tr key={pkg.slug} className="border-b border-[#E2E8F0]">
                      <td className="py-3 pr-4 font-medium">{pkg.name}</td>
                      <td className="py-3 pr-4 tabular">{pkg.price > 0 ? formatINR(pkg.price) : "Enquiry"}</td>
                      <td className="py-3 pr-4">{pkg.turnaroundDays ? `${pkg.turnaroundDays} days` : "—"}</td>
                      <td className="py-3 pr-4">{pkg.revisionsIncluded ?? "—"}</td>
                      <td className="py-3">{pkg.deliverables.slice(0, 2).join(" · ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section id="process" className="mx-auto w-[min(1200px,92%)] py-14">
          <h2 className="text-3xl font-semibold">How Content Club works</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {HOW_IT_WORKS.map((step) => (
              <article key={step.step} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <p className="text-sm font-semibold text-[#6E95D1]">{step.step}</p>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-[#475569]">{step.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-xs text-[#475569]">Submit a subscription request. Our team confirms the package and contacts you. No online payment is taken on this page.</p>
        </section>

        <section className="border-y border-[#E2E8F0] bg-white py-14">
          <div className="mx-auto grid w-[min(1200px,92%)] gap-4 md:grid-cols-3">
            {[
              ["Fixed catalogue pricing", "Published packages keep the approved price, GST and deliverables."],
              ["One workspace", "Brief, production, review and delivery stay in the client portal."],
              ["Human finish", "AI production is reviewed by the Urban Nexus team before release."],
            ].map(([title, body]) => (
              <article key={title}>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-[#475569]">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto w-[min(1200px,92%)] py-14">
          <h2 className="text-3xl font-semibold">Frequently asked questions</h2>
          <div className="mt-6 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
            {FAQS.map((item, index) => (
              <div key={item.q} className="px-5 py-4">
                <button type="button" className="flex w-full items-center justify-between text-left text-sm font-semibold" onClick={() => setOpenFaq(index)} aria-expanded={openFaq === index}>
                  {item.q}
                </button>
                {openFaq === index ? <p className="mt-2 text-sm text-[#475569]">{item.a}</p> : null}
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#163C6D] py-14 text-white">
          <div className="mx-auto flex w-[min(1200px,92%)] flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold">Ready to brief your next package?</h2>
              <p className="mt-2 text-sm text-slate-200">Send an enquiry. The Content Club team will review it and contact you. No payment is taken now.</p>
            </div>
            <a href="#packages" className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[#163C6D]">Explore packages</a>
          </div>
        </section>
      </main>
      <footer className="border-t border-[#E2E8F0] bg-white py-10">
        <div className="mx-auto flex w-[min(1200px,92%)] flex-col gap-3 text-sm text-[#475569] md:flex-row md:justify-between">
          <p>Content Club by Urban Nexus · Visakhapatnam</p>
          <div className="flex gap-4">
            <Link to="/services">Services</Link>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </footer>
      <Modal open={Boolean(selected)} title="Subscription request" onClose={() => setSelected(null)}>
        {selected ? (
          <form onSubmit={submit}>
            <input name="companyUrl" className="hidden" tabIndex={-1} autoComplete="off" />
            <div className="rounded-lg bg-[#F8FAFC] p-3 text-sm">
              <p className="font-medium">{selected.name}</p>
              <p className="mt-1 text-[#475569]">{selected.price > 0 ? `${formatINR(selected.price)} + GST ${formatINR(selected.gst)}` : "Price confirmed after review"}</p>
            </div>
            <div className="mt-4">
              <Field label="Package" required>
                <Select value={selected.slug} onChange={(event) => setSelected(packages.find((pkg) => pkg.slug === event.target.value) || selected)}>
                  {packages.map((pkg) => <option key={pkg.slug} value={pkg.slug}>{pkg.name} — {pkg.price > 0 ? `₹${pkg.price.toLocaleString("en-IN")}` : "Enquiry"}</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Name" required><Input name="name" required placeholder="Name" /></Field>
              <Field label="Email" required><Input name="email" type="email" required placeholder="Email" /></Field>
              <Field label="Phone"><Input name="phone" placeholder="Phone" /></Field>
              <Field label="Business name" required><Input name="company" required placeholder="Business name" /></Field>
              <Field label="Industry"><Input name="industry" placeholder="Business industry" /></Field>
              <Field label="Website"><Input name="website" placeholder="Business website (optional)" /></Field>
            </div>
            <div className="mt-3"><Field label="Requirements"><Textarea name="message" placeholder="Additional requirements" /></Field></div>
            <label className="mt-3 flex items-start gap-2 text-sm text-[#475569]"><input name="consent" type="checkbox" required /> I agree to be contacted about this subscription request. No payment is taken now.</label>
            <p className="mt-2 text-xs text-[#475569]">The price, GST and deliverables come from the current catalogue. A price typed in the browser is ignored.</p>
            <Button className="mt-4" disabled={busy}>{busy ? "Submitting..." : "Submit Subscription Request"}</Button>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
