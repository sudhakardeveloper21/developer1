"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const LINES = [
  { id: "shoots", label: "AI Brand Shoots" },
  { id: "subs", label: "Creative subscriptions" },
  { id: "agents", label: "AI agent setups" },
] as const;

type LineId = (typeof LINES)[number]["id"];

export function PackageLineTabs({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<LineId>("shoots");

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        {LINES.map((line) => (
          <button
            key={line.id}
            type="button"
            onClick={() => setActive(line.id)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition-colors",
              active === line.id
                ? "bg-brand-navy text-white"
                : "border border-brand-border bg-white text-brand-navy hover:bg-brand-surface/50",
            )}
          >
            {line.label}
          </button>
        ))}
      </div>
      {active === "shoots" ? (
        children
      ) : (
        <p className="mt-8 rounded-xl border border-brand-border bg-white p-6 text-sm text-brand-dark/70">
          {active === "subs"
            ? "Creative subscription plans are configured in the admin catalog before purchase."
            : "AI agent setup packages and Launch Kit briefs unlock after admin configuration."}
        </p>
      )}
    </>
  );
}