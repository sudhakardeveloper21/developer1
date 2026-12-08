import { describe, expect, it } from "vitest";
import { calculateTotalPaise, grossMarginPercent } from "./money";

describe("money", () => {
  it("calculates 18% GST in paise", () => {
    const { gstPaise, totalPaise } = calculateTotalPaise(1299900, 1800);
    expect(gstPaise).toBe(233982);
    expect(totalPaise).toBe(1533882);
  });

  it("computes gross margin", () => {
    const pct = grossMarginPercent(100000, 60, 10, 45000, 450);
    expect(pct).toBeGreaterThan(0);
  });
});