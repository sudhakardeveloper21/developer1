import type { AppRole } from "@/lib/constants/roles";
import { dashboardPathForRole } from "@/lib/constants/roles";

export function isPathAllowedForRole(pathname: string, role: AppRole): boolean {
  if (pathname.startsWith("/crm")) return role !== "client";
  if (pathname.startsWith("/portal")) return role === "client";
  return true;
}

export function safeRedirectPathAfterLogin(next: string | undefined, role: AppRole): string {
  const fallback = dashboardPathForRole(role);
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.startsWith("/login") || next.startsWith("/auth/callback")) return fallback;
  return isPathAllowedForRole(next, role) ? next : fallback;
}