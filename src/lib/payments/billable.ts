/** Payment and order rows that count toward revenue, GST books, and invoices. */
export type PaymentLike = {
  status?: string | null;
  payment_mode?: string | null;
};

export type OrderPaymentLike = {
  payment_status?: string | null;
  payment_mode?: string | null;
};

export function isBillablePayment(payment: PaymentLike): boolean {
  return payment.status === "captured" && (payment.payment_mode ?? "razorpay") === "razorpay";
}

export function isProductionReadyPayment(order: OrderPaymentLike): boolean {
  return order.payment_status === "captured" || order.payment_status === "simulated";
}

export function paymentStatusLabel(status: string, mode?: string | null): string {
  if (status === "simulated" || mode === "demo") return "Demo (no payment collected)";
  return status.replace(/_/g, " ");
}