export type PaymentMode = "razorpay" | "demo";

export function getServerPaymentMode(): PaymentMode {
  const mode = process.env.PAYMENT_MODE?.trim().toLowerCase();
  return mode === "demo" ? "demo" : "razorpay";
}

export function getPublicPaymentMode(): PaymentMode {
  const mode = process.env.NEXT_PUBLIC_PAYMENT_MODE?.trim().toLowerCase();
  return mode === "demo" ? "demo" : "razorpay";
}

export function isDemoPaymentMode(): boolean {
  return getServerPaymentMode() === "demo";
}