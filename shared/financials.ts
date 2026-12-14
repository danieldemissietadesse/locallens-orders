import { z } from 'zod';
import type { FinancialEstimate } from './types';
const amount = z.number().int().min(0).max(100_000_000).nullable();
export const financialInput = z.object({
  revenueCents: amount,
  purchaseCents: amount,
  extraCostCents: amount,
  avoidedCostCents: amount,
  displacedCents: amount,
  feeCents: amount,
  period: z.string().trim().min(1).max(80),
  evidence: z.string().trim().min(3).max(2000),
});
export const financialLabels = {
  revenueCents: 'New revenue',
  purchaseCents: 'Supplier payments',
  extraCostCents: 'Other added costs',
  avoidedCostCents: 'Current cost avoided',
  displacedCents: 'Profit displaced',
  feeCents: 'Platform fee',
} as const;
export function financialResult(value?: FinancialEstimate | null) {
  const missing = (Object.keys(financialLabels) as (keyof typeof financialLabels)[]).filter(
    (key) => value?.[key] == null,
  );
  if (!value || missing.length)
    return { netCents: null, costCents: null, missing: missing.map((key) => financialLabels[key]) };
  const costCents =
    value.purchaseCents! + value.extraCostCents! + value.displacedCents! + value.feeCents!;
  return {
    netCents: value.revenueCents! + value.avoidedCostCents! - costCents,
    costCents,
    missing: [],
  };
}
