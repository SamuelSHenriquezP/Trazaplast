import type { ConsolidationShare } from '@/types/domain';

// Redondear los acumulados conserva exactamente el total incluso con fracciones de gramo o peso.
export function allocateShares(shares: ConsolidationShare[], kg: number, cop: number) {
  const total = shares.reduce((sum, s) => sum + s.kg, 0);
  if (!Number.isFinite(total) || total <= 0) return [];
  let cumulative = 0,
    grams = 0,
    amount = 0,
    percent = 0;
  return shares.map((share) => {
    cumulative += share.kg;
    const ratio = cumulative / total;
    const nextGrams = Math.round(kg * 1000 * ratio);
    const nextAmount = Math.round(cop * ratio);
    const nextPercent = Math.round(100 * ratio);
    const result = {
      lotId: share.lotId,
      lotCode: share.lotCode,
      responsibleName: share.responsibleName,
      kg: (nextGrams - grams) / 1000,
      grossCop: nextAmount - amount,
      sharePercent: nextPercent - percent,
    };
    grams = nextGrams;
    amount = nextAmount;
    percent = nextPercent;
    return result;
  });
}
