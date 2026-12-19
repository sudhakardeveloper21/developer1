import { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="pattern-navy pattern-wave hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="relative z-10 text-lg font-semibold text-white">Content Club <span className="block text-xs font-medium uppercase tracking-[0.16em] text-[#D6E4F7]">by Urban Nexus</span></Link>
        <div className="relative z-10">
          <p className="text-sm uppercase tracking-[0.18em] text-[#D6E4F7]">Workspace access</p>
          <h1 className="mt-4 max-w-md text-4xl font-semibold leading-tight text-white">A calmer way to brief, produce and approve creative work.</h1>
          <p className="mt-4 max-w-md text-sm text-[#E8EEF7]">Sign in to review requests, track production and manage client delivery.</p>
        </div>
        <p className="relative z-10 text-xs text-[#E8EEF7]">Made in Visakhapatnam by the Urban Nexus team.</p>
      </section>
      <section className="flex items-center justify-center bg-[#F7F9FC] px-4 py-10">
        <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6">
          <p className="text-sm font-semibold text-[#163C6D] lg:hidden">Content Club</p>
          <h1 className="mt-2 text-[28px] font-semibold text-[#0F172A]">{title}</h1>
          <div className="mt-6">{children}</div>
        </div>
      </section>
    </main>
  );
}
