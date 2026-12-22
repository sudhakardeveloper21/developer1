import { Link } from "react-router-dom";

function LegalShell({ title, children }: { title: string; children: string }) {
  return (
    <main className="mx-auto min-h-screen w-[min(800px,92%)] py-10">
      <Link to="/" className="text-sm font-semibold text-[#163C6D]">Content Club</Link>
      <h1 className="mt-4 text-4xl font-semibold">{title}</h1>
      <p className="mt-4 text-sm leading-6 text-[#475569]">{children}</p>
      <p className="mt-6 text-sm text-[#475569]">Urban Nexus is a sole proprietorship. Content Club by Urban Nexus, Visakhapatnam.</p>
    </main>
  );
}

export function TermsPage() {
  return <LegalShell title="Terms">The full terms will be published here. Until then, send an enquiry and the Content Club team will confirm the package scope with you.</LegalShell>;
}

export function PrivacyPage() {
  return <LegalShell title="Privacy">We use your name, WhatsApp number, email and business details only to review your enquiry and deliver the work you request.</LegalShell>;
}

export function RefundPolicyPage() {
  return <LegalShell title="Refund policy">No online payment is taken on this site while pricing is under review. Payment terms are confirmed in writing before any invoice is issued.</LegalShell>;
}

export function ContactPage() {
  return <LegalShell title="Contact">Message the Content Club team on WhatsApp or email. We reply within one working day. Visakhapatnam, India.</LegalShell>;
}
