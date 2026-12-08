import { describe, expect, it } from "vitest";
import { canTransition } from "./transitions";

describe("order transitions", () => {
  it("allows linear progression", () => {
    expect(canTransition("paid", "brief_complete")).toBe(true);
    expect(canTransition("paid", "delivered")).toBe(false);
  });

  it("allows QA send-back", () => {
    expect(canTransition("quality_check", "in_production")).toBe(true);
  });
});