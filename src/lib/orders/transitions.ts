export const ORDER_STAGES = [
  "paid",
  "brief_complete",
  "brief_checked",
  "queued",
  "in_production",
  "quality_check",
  "delivered",
  "approved",
] as const;

export type OrderStage = (typeof ORDER_STAGES)[number];

const ALLOWED: Record<OrderStage, OrderStage[]> = {
  paid: ["brief_complete"],
  brief_complete: ["brief_checked"],
  brief_checked: ["queued"],
  queued: ["in_production"],
  in_production: ["quality_check"],
  quality_check: ["delivered", "in_production"],
  delivered: ["approved"],
  approved: [],
};

export function canTransition(from: OrderStage, to: OrderStage): boolean {
  return ALLOWED[from]?.includes(to) ?? false;
}

export function assertTransition(from: OrderStage, to: OrderStage): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid order transition: ${from} → ${to}`);
  }
}