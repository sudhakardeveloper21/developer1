import { describe, expect, it } from "vitest";
import { normalizeAppBaseUrl, authAbsoluteUrl } from "@/lib/env";

describe("normalizeAppBaseUrl", () => {
  it("adds https to bare hostname", () => {
    expect(normalizeAppBaseUrl("sunny-yellowgreen-hedgehog-44.hostingersite.com")).toBe(
      "https://sunny-yellowgreen-hedgehog-44.hostingersite.com",
    );
  });

  it("preserves explicit https URL", () => {
    expect(normalizeAppBaseUrl("https://example.com/")).toBe("https://example.com");
  });
});

describe("authAbsoluteUrl", () => {
  it("does not throw for bare hostname base", () => {
    const url = authAbsoluteUrl(
      "sunny-yellowgreen-hedgehog-44.hostingersite.com",
      "/portal/orders",
    );
    expect(url.toString()).toBe("https://sunny-yellowgreen-hedgehog-44.hostingersite.com/portal/orders");
  });
});