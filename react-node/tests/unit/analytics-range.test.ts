import { describe, expect, it } from "vitest";
import { resolveDateRange } from "../../server/src/services/analytics";
import { maskEmail } from "../../server/src/services/passwordChange";
import { hashToken } from "../../server/src/services/subscriptions";

describe("dashboard date ranges", () => {
  it("resolves last 7 days without inventing a custom window", () => {
    const range = resolveDateRange({ preset: "last_7" });
    const days = Math.round((range.to.getTime() - range.from.getTime()) / 86400000);
    expect(days).toBeGreaterThanOrEqual(6);
    expect(days).toBeLessThanOrEqual(7);
    expect(range.previousTo.getTime()).toBeLessThan(range.from.getTime());
  });

  it("uses the supplied custom range", () => {
    const range = resolveDateRange({ preset: "custom", from: "2026-01-01", to: "2026-01-31" });
    expect(range.from.getFullYear()).toBe(2026);
    expect(range.to.getMonth()).toBe(0);
  });
});

describe("password change helpers", () => {
  it("masks the registered email", () => {
    expect(maskEmail("coastal@demo.contentclub.example")).toBe("c***@demo.contentclub.example");
  });

  it("stores only a token hash", () => {
    const token = "a".repeat(64);
    expect(hashToken(token)).not.toBe(token);
    expect(hashToken(token)).toHaveLength(64);
  });
});
