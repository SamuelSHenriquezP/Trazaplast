import type {
  BuyerRequest,
  CitizenReport,
  DeliveryRecord,
  MaterialLot,
  RecoveryOperation,
  ZoneCategory,
} from '@/types/domain';

export type ImpactDateRange = '7d' | '30d' | '90d' | 'all';

export interface ImpactFilters {
  dateRange: ImpactDateRange;
  zoneCategory: ZoneCategory | 'all';
  material: string | 'all';
  organization: string | 'all';
}

export interface ImpactMetricsResult {
  reportsReceived: number;
  reportsPending: number;
  operationsCompleted: number;
  lotsRegistered: number;
  participatingOrganizations: number;
  estimatedKgFromOpportunities: number;
  declaredRecoveredKg: number;
  verifiedRecoveredKg: number;
  deliveredKg: number;
  utilizationConfirmedKg: number;
  avgAttentionHours: number | null;
  sectorConcentration: Array<{
    sector: string;
    reportes: number;
    kgDeclarados: number;
    kgVerificados: number;
  }>;
  materialDistribution: Array<{ material: string; kg: number }>;
  temporalSeries: Array<{ fecha: string; declaradosKg: number; verificadosKg: number }>;
  economicSimulation: {
    isSimulated: true;
    materialValueCop: number;
    recovererRemunerationCop: number;
    environmentalFundCop: number;
    educationInvestmentCop: number;
    beachProtectionCop: number;
    methodologyNote: string;
  };
}

function isWithinDateRange(isoDate: string, range: ImpactDateRange, nowMs: number): boolean {
  if (range === 'all') return true;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return true;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return nowMs - ts <= days * 86_400_000;
}

const SECTOR_LABEL: Record<string, string> = {
  bocagrande: 'Bocagrande',
  'el-laguito': 'El Laguito',
  castillogrande: 'Castillogrande',
  'centro-historico': 'Centro Histórico',
  getsemani: 'Getsemaní',
};

/**
 * Agregador puro para el Dashboard de Impacto (SPEC Sección 15).
 * - Deduplica lotes estrictamente por `lot.id`: jamás cuenta un lote dos veces al cambiar de estado.
 * - Separa estrictamente valores estimados, declarados y verificados.
 * - Jamás suma reportes ciudadanos como kg recuperados.
 * - Jamás inventa equivalencias de CO2 sin metodología aprobada.
 */
export function computeImpactMetrics(params: {
  reports: CitizenReport[];
  opportunities: RecoveryOperation[];
  lots: MaterialLot[];
  deliveries: DeliveryRecord[];
  buyerRequests: BuyerRequest[];
  filters: ImpactFilters;
  nowMs?: number;
}): ImpactMetricsResult {
  const { reports, opportunities, lots, deliveries, buyerRequests, filters } = params;
  const nowMs = params.nowMs ?? Date.now();

  const matchZone = (cat: ZoneCategory) =>
    filters.zoneCategory === 'all' || cat === filters.zoneCategory;
  const matchMat = (mat: string) =>
    filters.material === 'all' || mat.toLowerCase().includes(filters.material.toLowerCase());
  const matchOrg = (org?: string) =>
    filters.organization === 'all' ||
    (org ?? '').toLowerCase() === filters.organization.toLowerCase();

  const filteredReports = reports.filter(
    (r) =>
      matchZone(r.zoneCategory) &&
      matchMat(r.declaredMaterial) &&
      isWithinDateRange(r.reportedAt, filters.dateRange, nowMs),
  );

  const filteredOps = opportunities.filter(
    (op) =>
      matchZone(op.zoneCategory) &&
      matchMat(op.expectedMaterial) &&
      isWithinDateRange(op.createdAt, filters.dateRange, nowMs),
  );

  // Deduplicación estricta por lot.id para evitar doble conteo ante cambios de estado
  const uniqueLots = Array.from(new Map(lots.map((l) => [l.id, l])).values()).filter(
    (l) =>
      matchZone(l.zoneCategory) &&
      matchMat(l.verifiedMaterial ?? l.declaredMaterial) &&
      matchOrg(l.organizationName ?? 'Red local de recuperadores') &&
      isWithinDateRange(l.createdAt, filters.dateRange, nowMs),
  );

  let declaredRecoveredKg = 0;
  let verifiedRecoveredKg = 0;
  let deliveredKg = 0;
  let utilizationConfirmedKg = 0;

  const materialMap = new Map<string, number>();
  const sectorMap = new Map<
    string,
    { sector: string; reportes: number; kgDeclarados: number; kgVerificados: number }
  >();
  const dateMap = new Map<string, { fecha: string; declaradosKg: number; verificadosKg: number }>();

  const ensureSector = (sectorId: string) => {
    const label = SECTOR_LABEL[sectorId] ?? sectorId;
    let entry = sectorMap.get(sectorId);
    if (!entry) {
      entry = { sector: label, reportes: 0, kgDeclarados: 0, kgVerificados: 0 };
      sectorMap.set(sectorId, entry);
    }
    return entry;
  };

  for (const r of filteredReports) {
    ensureSector(r.sectorId).reportes += 1;
  }

  for (const lot of uniqueLots) {
    declaredRecoveredKg += lot.declaredWeightKg;
    const verified = typeof lot.verifiedWeightKg === 'number' ? lot.verifiedWeightKg : 0;
    verifiedRecoveredKg += verified;

    if (lot.status === 'entregado' || lot.status === 'aprovechamiento_confirmado') {
      deliveredKg += lot.verifiedWeightKg ?? lot.declaredWeightKg;
    }
    if (lot.status === 'aprovechamiento_confirmado') {
      utilizationConfirmedKg += lot.verifiedWeightKg ?? lot.declaredWeightKg;
    }

    const matKey = lot.verifiedMaterial ?? lot.declaredMaterial;
    materialMap.set(
      matKey,
      (materialMap.get(matKey) ?? 0) + (lot.verifiedWeightKg ?? lot.declaredWeightKg),
    );

    const sec = ensureSector(lot.sectorId);
    sec.kgDeclarados += lot.declaredWeightKg;
    sec.kgVerificados += verified;

    const day = lot.createdAt.slice(0, 10);
    const dEntry = dateMap.get(day) ?? { fecha: day, declaradosKg: 0, verificadosKg: 0 };
    dEntry.declaradosKg += lot.declaredWeightKg;
    dEntry.verificadosKg += verified;
    dateMap.set(day, dEntry);
  }

  const estimatedKgFromOpportunities = filteredOps
    .filter((o) => o.status !== 'completada' && o.status !== 'cancelada')
    .reduce((sum, o) => sum + o.estimatedKg, 0);

  const orgSet = new Set<string>();
  for (const r of buyerRequests) orgSet.add(r.buyerName);
  for (const l of uniqueLots) {
    if (l.organizationName) orgSet.add(l.organizationName);
  }
  for (const d of deliveries) {
    if (d.receiverOrganization) orgSet.add(d.receiverOrganization);
  }

  // Tiempo promedio de atención (horas entre creación del lote y entrega confirmada)
  const attentionHours: number[] = [];
  for (const d of deliveries) {
    if (d.status !== 'recibida' && d.status !== 'aprovechamiento_confirmado') continue;
    for (const lot of uniqueLots) {
      if (lot.id !== d.lotId && (!d.consolidationId || lot.consolidationId !== d.consolidationId))
        continue;
      const diff = Date.parse(d.date) - Date.parse(lot.createdAt);
      if (Number.isFinite(diff) && diff >= 0) attentionHours.push(diff / 3_600_000);
    }
  }
  const avgAttentionHours =
    attentionHours.length > 0
      ? Math.round((attentionHours.reduce((a, b) => a + b, 0) / attentionHours.length) * 10) / 10
      : null;

  // Simulación económica transparente (diferenciada de dinero real)
  const avgPrice =
    buyerRequests.length > 0
      ? buyerRequests.reduce((s, r) => s + r.pricePerKgCop, 0) / buyerRequests.length
      : 1500;
  const materialValueCop = Math.round(
    uniqueLots.reduce(
      (sum, lot) =>
        sum +
        (lot.verifiedWeightKg ?? lot.declaredWeightKg) *
          (lot.pricePerKgCop ??
            buyerRequests.find((req) => req.id === lot.buyerRequestId)?.pricePerKgCop ??
            avgPrice),
      0,
    ),
  );

  return {
    reportsReceived: filteredReports.length,
    reportsPending: filteredReports.filter(
      (r) =>
        r.reportStatus === 'reportado' ||
        r.reportStatus === 'en_analisis' ||
        r.reportStatus === 'pendiente_revision' ||
        r.reportStatus === 'disponible_recuperacion',
    ).length,
    operationsCompleted: filteredOps.filter((o) => o.status === 'completada').length,
    lotsRegistered: uniqueLots.length,
    participatingOrganizations: orgSet.size,
    estimatedKgFromOpportunities: Math.round(estimatedKgFromOpportunities * 10) / 10,
    declaredRecoveredKg: Math.round(declaredRecoveredKg * 10) / 10,
    verifiedRecoveredKg: Math.round(verifiedRecoveredKg * 10) / 10,
    deliveredKg: Math.round(deliveredKg * 10) / 10,
    utilizationConfirmedKg: Math.round(utilizationConfirmedKg * 10) / 10,
    avgAttentionHours,
    sectorConcentration: Array.from(sectorMap.values()).sort(
      (a, b) => b.kgDeclarados + b.reportes * 10 - (a.kgDeclarados + a.reportes * 10),
    ),
    materialDistribution: Array.from(materialMap.entries()).map(([material, kg]) => ({
      material,
      kg: Math.round(kg * 10) / 10,
    })),
    temporalSeries: Array.from(dateMap.values()).sort((a, b) => a.fecha.localeCompare(b.fecha)),
    economicSimulation: {
      isSimulated: true,
      materialValueCop,
      recovererRemunerationCop: materialValueCop,
      environmentalFundCop: Math.round(materialValueCop * 0.05),
      educationInvestmentCop: Math.round(materialValueCop * 0.03),
      beachProtectionCop: Math.round(materialValueCop * 0.02),
      methodologyNote:
        'Simulación económica referencial basada en precios de demostración. No representa dinero recaudado ni distribuido. No se reportan equivalencias de CO₂ por no contar aún con factor de emisión certificado para la planta receptora.',
    },
  };
}
