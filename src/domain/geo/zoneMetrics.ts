import type {
  BuyerRequest,
  CitizenReport,
  MaterialLot,
  RecoveryOperation,
  ZoneActivitySummary,
} from '@/types/domain';

export interface ZoneMetricsInput {
  zoneId: string;
  buyerRequests: BuyerRequest[];
  opportunities: RecoveryOperation[];
  reports: CitizenReport[];
  lots: MaterialLot[];
}

/**
 * Pure deterministic calculation of per-zone operational and economic activity.
 * Guarantees no double counting of lots across status transitions and keeps
 * declared vs verified recovered kilograms strictly separated.
 */
export function computeZoneActivity({
  zoneId,
  buyerRequests,
  opportunities,
  reports,
  lots,
}: ZoneMetricsInput): ZoneActivitySummary {
  const zoneOpportunities = opportunities.filter(
    (op) => op.sectorId === zoneId && op.status !== 'cancelada',
  );
  const openOpportunities = zoneOpportunities.filter(
    (op) => op.status === 'disponible' || op.status === 'asignada' || op.status === 'en_proceso',
  );

  // Active demand includes buyer requests whose delivery point is in the zone
  // OR that have open recovery opportunities linked to this zone.
  const linkedRequestIds = new Set(
    zoneOpportunities
      .map((op) => op.buyerRequestId)
      .filter((id): id is string => Boolean(id)),
  );
  const relevantRequests = buyerRequests.filter(
    (req) =>
      (req.status === 'abierta' || req.status === 'en_cumplimiento') &&
      (req.deliveryPoint.sectorId === zoneId || linkedRequestIds.has(req.id)),
  );

  const activeDemandTargetKg = relevantRequests.reduce(
    (acc, req) => acc + Math.max(0, req.targetQuantityKg - req.fulfilledKg),
    0,
  );

  const bestPricePerKgCop = openOpportunities.reduce(
    (max, op) => Math.max(max, op.pricePerKgCop),
    relevantRequests.reduce((max, req) => Math.max(max, req.pricePerKgCop), 0),
  );

  const zoneReports = reports.filter((r) => r.sectorId === zoneId);

  // Deduplicate lots by unique ID so status transitions never double-count kg.
  const uniqueZoneLots = new Map<string, MaterialLot>();
  for (const lot of lots) {
    if (lot.sectorId === zoneId && !uniqueZoneLots.has(lot.id)) {
      uniqueZoneLots.set(lot.id, lot);
    }
  }

  let declaredRecoveredKg = 0;
  let verifiedRecoveredKg = 0;
  for (const lot of uniqueZoneLots.values()) {
    declaredRecoveredKg += lot.declaredWeightKg;
    if (typeof lot.verifiedWeightKg === 'number') {
      verifiedRecoveredKg += lot.verifiedWeightKg;
    }
  }

  return {
    zoneId,
    activeDemandCount: relevantRequests.length,
    activeDemandTargetKg,
    openOpportunitiesCount: openOpportunities.length,
    bestPricePerKgCop,
    reportsCount: zoneReports.length,
    lotsCount: uniqueZoneLots.size,
    declaredRecoveredKg,
    verifiedRecoveredKg,
  };
}
