import { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#F6EDED]">
      <header className="bg-[#163C6D] px-6 py-4 text-white">
        <Link to="/" className="text-base font-semibold">Content Club <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#DCE5F5]">by Urban Nexus</span></Link>
      </header>
      <section className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-md items-center px-4 py-10">
        <div className="w-full rounded-xl border border-[#E1DFE2] bg-white p-6">
          <h1 className="text-[28px] font-semibold text-[#101D30]">{title}</h1>
          <div className="mt-6">{children}</div>
        </div>
      </section>
    </main>
  );
}
