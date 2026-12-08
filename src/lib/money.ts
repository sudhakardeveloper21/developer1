export function calculateGstPaise(subtotalPaise: number, gstRateBps: number): number {
  return Math.round((subtotalPaise * gstRateBps) / 10000);
}

export function calculateTotalPaise(subtotalPaise: number, gstRateBps: number): {
  gstPaise: number;
  totalPaise: number;
} {
  const gstPaise = calculateGstPaise(subtotalPaise, gstRateBps);
  return { gstPaise, totalPaise: subtotalPaise + gstPaise };
}

export function grossMarginPercent(
  revenuePaise: number,
  labourMinutes: number,
  credits: number,
  labourCostPaisePerHour: number,
  aiCreditCostPaise: number,
): number {
  if (revenuePaise <= 0) return 0;
  const labourCost = Math.round((labourMinutes / 60) * labourCostPaisePerHour);
  const creditCost = credits * aiCreditCostPaise;
  const grossProfit = revenuePaise - labourCost - creditCost;
  return Math.round((grossProfit / revenuePaise) * 10000) / 100;
}