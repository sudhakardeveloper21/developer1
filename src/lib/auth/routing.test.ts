import { describe, expect, it } from "vitest";
import {
  isBrowserNavigationPath,
  isPathAllowedForRole,
  safeRedirectPathAfterLogin,
  sanitizeLoginNextPath,
} from "@/lib/auth/routing";

describe("auth routing", () => {
  it("restricts portal to clients", () => {
    expect(isPathAllowedForRole("/portal/orders", "client")).toBe(true);
    expect(isPathAllowedForRole("/portal/orders", "super_admin")).toBe(false);
  });

  it("restricts crm to staff", () => {
    expect(isPathAllowedForRole("/crm", "sales_executive")).toBe(true);
    expect(isPathAllowedForRole("/crm", "client")).toBe(false);
  });

  it("rejects API and auth-handler paths for post-login redirect", () => {
    expect(isBrowserNavigationPath("/api/auth/complete-sign-in")).toBe(false);
    expect(sanitizeLoginNextPath("/api/auth/whoami")).toBeUndefined();
    expect(safeRedirectPathAfterLogin("/api/auth/complete-sign-in", "super_admin")).toBe("/crm");
  });

  it("falls back when next path mismatches role", () => {
    expect(safeRedirectPathAfterLogin("/portal", "super_admin")).toBe("/crm");
    expect(safeRedirectPathAfterLogin("/crm", "client")).toBe("/portal");
    expect(safeRedirectPathAfterLogin("/portal/orders", "client")).toBe("/portal/orders");
  });
});