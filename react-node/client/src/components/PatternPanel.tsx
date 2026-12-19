import { ReactNode } from "react";

export function PatternPanel({
  children,
  tone = "navy",
  className = "",
}: {
  children: ReactNode;
  tone?: "navy" | "light" | "card";
  className?: string;
}) {
  const toneClass = tone === "navy" ? "pattern-navy pattern-wave text-white" : tone === "light" ? "pattern-light" : "pattern-card";
  return <section className={`rounded-2xl border border-[#E2E8F0] p-5 shadow-sm ${toneClass} ${className}`}>{children}</section>;
}
