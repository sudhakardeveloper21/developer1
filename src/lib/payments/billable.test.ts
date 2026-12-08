import { describe, expect, it } from "vitest";
import { isBillablePayment, isProductionReadyPayment } from "@/lib/payments/billable";

describe("billable payments", () => {
  it("counts only captured razorpay", () => {
    expect(isBillablePayment({ status: "captured", payment_mode: "razorpay" })).toBe(true);
    expect(isBillablePayment({ status: "simulated", payment_mode: "demo" })).toBe(false);
    expect(isBillablePayment({ status: "captured", payment_mode: "demo" })).toBe(false);
  });

  it("allows simulated orders into production workflow", () => {
    expect(isProductionReadyPayment({ payment_status: "captured" })).toBe(true);
    expect(isProductionReadyPayment({ payment_status: "simulated", payment_mode: "demo" })).toBe(
      true,
    );
    expect(isProductionReadyPayment({ payment_status: "pending" })).toBe(false);
  });
});