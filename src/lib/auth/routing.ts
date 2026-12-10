import type { AppRole } from "@/lib/constants/roles";
import { dashboardPathForRole } from "@/lib/constants/roles";

/** Post-login destinations must be normal pages — never API/auth handlers (GET 405 loops). */
export function isBrowserNavigationPath(pathname: string): boolean {
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return false;
  if (pathname.startsWith("/api/")) return false;
  if (pathname.startsWith("/_next")) return false;
  if (pathname.includes("complete-sign-in")) return false;
  if (pathname.startsWith("/auth/complete")) return false;
  return true;
}

export function sanitizeLoginNextPath(next: string | null | undefined): string | undefined {
  if (!next) return undefined;
  const trimmed = next.trim();
  return isBrowserNavigationPath(trimmed) ? trimmed : undefined;
}

export function isPathAllowedForRole(pathname: string, role: AppRole): boolean {
  if (pathname.startsWith("/crm")) return role !== "client";
  if (pathname.startsWith("/portal")) return role === "client";
  return true;
}

export function safeRedirectPathAfterLogin(next: string | undefined, role: AppRole): string {
  const fallback = dashboardPathForRole(role);
  const cleaned = sanitizeLoginNextPath(next);
  if (!cleaned) return fallback;
  if (cleaned.startsWith("/login") || cleaned.startsWith("/auth/callback")) return fallback;
  return isPathAllowedForRole(cleaned, role) ? cleaned : fallback;
}