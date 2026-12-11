import type {
  BuyerRequest,
  DeliveryRecord,
  LotConsolidation,
  MaterialLot,
  RecovererCostEntry,
  RecoveryOperation,
  Reservation,
} from '@/types/domain';

export interface GrossIncomeEstimate {
  weightKg: number;
  pricePerKgCop: number;
  grossCop: number;
  disclaimer: string;
}

export function calculateGrossIncomeCop(
  weightKg: number,
  pricePerKgCop: number,
): GrossIncomeEstimate {
  const safeWeight = Math.max(0, Number.isFinite(weightKg) ? weightKg : 0);
  const safePrice = Math.max(0, Number.isFinite(pricePerKgCop) ? pricePerKgCop : 0);
  return {
    weightKg: Math.round(safeWeight * 10) / 10,
    pricePerKgCop: Math.round(safePrice),
    grossCop: Math.round(safeWeight * safePrice),
    disclaimer:
      'Ingreso bruto estimado (Peso × $/kg). No descuenta costos operativos de transporte, limpieza o empaque ni constituye pago garantizado.',
  };
}

export interface RecovererEconomicsSummary {
  estimatedGrossCop: number;
  agreedGrossCop: number;
  confirmedGrossCop: number;
  totalCostsCop: number;
  estimatedNetCop: number;
  declaredKg: number;
  verifiedKg: number;
  completedOperationsCount: number;
  activeOperationsCount: number;
}

export function calculateRecovererEconomics(params: {
  lots: MaterialLot[];
  opportunities: RecoveryOperation[];
  reservations: Reservation[];
  deliveries: DeliveryRecord[];
  costs: RecovererCostEntry[];
  buyerRequests: BuyerRequest[];
}): RecovererEconomicsSummary {
  const { lots, opportunities, reservations, deliveries, costs, buyerRequests } = params;

  const priceByRequest = new Map(buyerRequests.map((r) => [r.id, r.pricePerKgCop]));
  const defaultPrice = buyerRequests[0]?.pricePerKgCop ?? 1500;

  // Deduplicar lotes por id
  const uniqueLots = Array.from(new Map(lots.map((l) => [l.id, l])).values());

  let declaredKg = 0;
  let verifiedKg = 0;
  let estimatedGrossCop = 0;
  let agreedGrossCop = 0;
  let confirmedGrossCop = 0;

  for (const lot of uniqueLots) {
    declaredKg += lot.declaredWeightKg;
    if (typeof lot.verifiedWeightKg === 'number') {
      verifiedKg += lot.verifiedWeightKg;
    }

    const unitPrice =
      lot.pricePerKgCop ??
      (lot.buyerRequestId ? priceByRequest.get(lot.buyerRequestId) : undefined) ??
      defaultPrice;

    if (lot.status === 'aprovechamiento_confirmado' || lot.status === 'entregado') {
      const effectiveKg = lot.verifiedWeightKg ?? lot.declaredWeightKg;
      confirmedGrossCop += Math.round(effectiveKg * unitPrice);
    } else if (lot.status === 'reservado' || lot.status === 'consolidado') {
      agreedGrossCop += Math.round(lot.declaredWeightKg * unitPrice);
    } else {
      estimatedGrossCop += Math.round(lot.declaredWeightKg * unitPrice);
    }
  }

  // Sumar oportunidades asignadas o en proceso que aún no generaron lote
  const lotOpIds = new Set(uniqueLots.flatMap((l) => l.sourceOperationIds));
  for (const op of opportunities) {
    if (
      (op.status === 'asignada' || op.status === 'en_proceso') &&
      !lotOpIds.has(op.id)
    ) {
      estimatedGrossCop += Math.round(op.estimatedKg * op.pricePerKgCop);
    }
  }

  // Si existen reservas activas sin lote duplicado, mantener coherencia
  void reservations;
  void deliveries;

  const totalCostsCop = costs.reduce((sum, c) => sum + Math.max(0, c.amountCop), 0);
  const totalGrossBasis = confirmedGrossCop + agreedGrossCop + estimatedGrossCop;
  const estimatedNetCop = totalGrossBasis - totalCostsCop;

  const completedOperationsCount = opportunities.filter((o) => o.status === 'completada').length;
  const activeOperationsCount = opportunities.filter(
    (o) => o.status === 'asignada' || o.status === 'en_proceso',
  ).length;

  return {
    estimatedGrossCop,
    agreedGrossCop,
    confirmedGrossCop,
    totalCostsCop,
    estimatedNetCop,
    declaredKg: Math.round(declaredKg * 10) / 10,
    verifiedKg: Math.round(verifiedKg * 10) / 10,
    completedOperationsCount,
    activeOperationsCount,
  };
}

export interface ThreePillarsSummary {
  materialValueCop: number;
  recovererGrossCop: number;
  proportionalShares: Array<{
    lotCode: string;
    responsibleName: string;
    kg: number;
    sharePercent: number;
    grossCop: number;
  }>;
  industrialFulfilledKg: number;
  industrialTargetKg: number;
  industrialCompletionPercent: number;
  communitySimulation: {
    isSimulated: true;
    environmentalFundCop: number;
    educationCop: number;
    beachProtectionCop: number;
    totalSimulatedReturnCop: number;
    note: string;
  };
}

export function calculateThreePillarsSummary(params: {
  delivery: DeliveryRecord;
  buyerRequest?: BuyerRequest | null;
  consolidation?: LotConsolidation | null;
}): ThreePillarsSummary {
  const { delivery, buyerRequest, consolidation } = params;
  const unitPrice = buyerRequest?.pricePerKgCop ?? 1500;
  const effectiveKg = delivery.receivedKg > 0 ? delivery.receivedKg : delivery.dispatchedKg;
  const materialValueCop = Math.round(effectiveKg * unitPrice);

  const proportionalShares = consolidation
    ? consolidation.shares.map((s) => {
        const shareKg = Math.round(effectiveKg * s.shareRatio * 10) / 10;
        return {
          lotCode: s.lotCode,
          responsibleName: s.responsibleName,
          kg: shareKg,
          sharePercent: Math.round(s.shareRatio * 100),
          grossCop: Math.round(materialValueCop * s.shareRatio),
        };
      })
    : [
        {
          lotCode: delivery.lotId ?? delivery.code,
          responsibleName: delivery.deliveryResponsible,
          kg: effectiveKg,
          sharePercent: 100,
          grossCop: materialValueCop,
        },
      ];

  const targetKg = buyerRequest?.targetQuantityKg ?? effectiveKg;
  const fulfilledKg = buyerRequest?.fulfilledKg ?? effectiveKg;

  // Simulación transparente de retorno ambiental comunitario (10 % referencial, nunca dinero recaudado real)
  const environmentalFundCop = Math.round(materialValueCop * 0.05);
  const educationCop = Math.round(materialValueCop * 0.03);
  const beachProtectionCop = Math.round(materialValueCop * 0.02);

  return {
    materialValueCop,
    recovererGrossCop: materialValueCop,
    proportionalShares,
    industrialFulfilledKg: fulfilledKg,
    industrialTargetKg: targetKg,
    industrialCompletionPercent:
      targetKg > 0 ? Math.min(100, Math.round((fulfilledKg / targetKg) * 100)) : 0,
    communitySimulation: {
      isSimulated: true,
      environmentalFundCop,
      educationCop,
      beachProtectionCop,
      totalSimulatedReturnCop: environmentalFundCop + educationCop + beachProtectionCop,
      note: 'Simulación referencial de retorno ambiental comunitario (5 % fondo ambiental, 3 % educación, 2 % protección de playas). No representa dinero efectivamente recaudado ni distribuido.',
    },
  };
}
