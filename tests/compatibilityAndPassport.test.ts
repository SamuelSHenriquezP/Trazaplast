import { describe, expect, it } from 'vitest';
import {
  evaluateConsolidationCompatibility,
  evaluateLotCompatibility,
} from '@/domain/compatibility/compatibilityEngine';
import { computeImpactMetrics } from '@/domain/impact/impactMetrics';
import { buildPublicPassport } from '@/domain/passport/publicPassport';
import type {
  BuyerRequest,
  LotConsolidation,
  MaterialLot,
} from '@/types/domain';

const requestPet: BuyerRequest = {
  id: 'req-pet',
  code: 'DEM-PET',
  buyerOrganizationId: 'org-ind',
  buyerName: 'Transformadora Demo',
  materialCatalogId: 'pet_clear_bottle',
  materialLabel: 'PET transparente',
  color: 'Transparente',
  presentation: 'Compactado',
  cleanlinessRequired: 'limpio',
  requirements: ['Limpio'],
  targetQuantityKg: 100,
  minBatchKg: 40,
  frequency: 'semanal',
  pricePerKgCop: 1500,
  isPriceDemoReference: true,
  deliveryPoint: {
    name: 'Acopio',
    sectorId: 'bocagrande',
    zoneCategory: 'playa',
    coords: { lon: -75.55, lat: 10.41 },
    schedule: 'L-V',
    conditions: 'Limpio',
  },
  committedKg: 0,
  fulfilledKg: 0,
  status: 'abierta',
  isDemo: true,
  createdAt: '2026-12-10T00:00:00Z',
};

function makeLot(overrides: Partial<MaterialLot> = {}): MaterialLot {
  return {
    id: 'lot-1',
    code: 'TP-00050',
    publicToken: 'trzp-pub-50',
    sourceOperationIds: [],
    sectorId: 'bocagrande',
    zoneCategory: 'playa',
    coords: { lon: -75.5539, lat: 10.4065 },
    declaredMaterial: 'PET transparente',
    verifiedMaterial: 'PET transparente',
    color: 'Transparente',
    cleanliness: 'limpio',
    verifiedCleanliness: 'limpio',
    hasRiskFlag: false,
    declaredWeightKg: 45,
    verifiedWeightKg: 44,
    responsibleName: 'Mateo Herrera',
    organizationName: 'EcoCosta',
    status: 'disponible',
    evidence: [
      {
        id: 'ev-1',
        kind: 'lote',
        label: 'Foto',
        fileName: 'lote.jpg',
        capturedAt: '2026-12-10T00:00:00Z',
        uploadedBy: 'Mateo',
      },
    ],
    events: [
      {
        id: 'e-1',
        type: 'creado',
        title: 'Registro',
        detail: 'Contacto privado: mateo@ejemplo.com tel +57 300 123 4567',
        actorRole: 'RECUPERADOR',
        actorLabel: 'Mateo Herrera',
        at: '2026-12-10T00:00:00Z',
      },
    ],
    isDemo: false,
    createdAt: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

describe('Motor determinista de compatibilidad y consolidación', () => {
  it('aprueba (cumple) únicamente cuando el 100% de criterios obligatorios se cumplen', () => {
    const ok = evaluateLotCompatibility(makeLot(), requestPet);
    expect(ok.compatible).toBe(true);
    expect(ok.canRequestDelivery).toBe(true);
    expect(ok.criteria.every((c) => c.status === 'cumple')).toBe(true);
  });

  it('marca pendiente_verificacion si faltan verificaciones físicas o evidencia', () => {
    const pending = evaluateLotCompatibility(
      makeLot({ verifiedMaterial: undefined, verifiedWeightKg: undefined, evidence: [] }),
      requestPet,
    );
    expect(pending.compatible).toBe(false);
    expect(pending.canRequestDelivery).toBe(false);
    expect(pending.criteria.some((c) => c.status === 'pendiente_verificacion')).toBe(true);
  });

  it('marca no_cumple por peso insuficiente, material contaminado o riesgo', () => {
    const bad = evaluateLotCompatibility(
      makeLot({ verifiedWeightKg: 15, verifiedCleanliness: 'contaminado', hasRiskFlag: true }),
      requestPet,
    );
    expect(bad.compatible).toBe(false);
    expect(bad.criteria.filter((c) => c.status === 'no_cumple').length).toBeGreaterThanOrEqual(3);
  });

  it('en consolidación señala exactamente qué lote bloquea el consolidado', () => {
    const goodLot = makeLot({ id: 'l-good', code: 'TP-00101', declaredWeightKg: 25, verifiedWeightKg: 25 });
    const badLot = makeLot({
      id: 'l-bad',
      code: 'TP-00102',
      declaredWeightKg: 25,
      verifiedWeightKg: 25,
      verifiedCleanliness: 'contaminado',
    });
    const cons: LotConsolidation = {
      id: 'cons-1',
      code: 'CONS-001',
      buyerRequestId: requestPet.id,
      lotIds: ['l-good', 'l-bad'],
      shares: [
        { lotId: 'l-good', lotCode: 'TP-00101', responsibleName: 'Ana', kg: 25, shareRatio: 0.5 },
        { lotId: 'l-bad', lotCode: 'TP-00102', responsibleName: 'Luis', kg: 25, shareRatio: 0.5 },
      ],
      totalDeclaredKg: 50,
      totalVerifiedKg: 50,
      status: 'abierta',
      createdAt: '2026-12-10T00:00:00Z',
    };

    const report = evaluateConsolidationCompatibility(cons, [goodLot, badLot], requestPet);
    expect(report.compatible).toBe(false);
    expect(report.blockingLots).toHaveLength(1);
    expect(report.blockingLots[0]?.lotCode).toBe('TP-00102');
  });
});

describe('Privacidad del Pasaporte Digital QR e Impacto sin doble conteo', () => {
  it('filtra correos y teléfonos y jamás expone coordenadas exactas privadas en el pasaporte público', () => {
    const pub = buildPublicPassport({ lot: makeLot(), buyerRequest: requestPet });
    expect(pub.milestones).toHaveLength(6);
    const serialized = JSON.stringify(pub);
    expect(serialized).not.toContain('mateo@ejemplo.com');
    expect(serialized).not.toContain('300 123 4567');
    expect(serialized).not.toContain('-75.5539');
  });

  it('no duplica un mismo lote en el Dashboard de Impacto al aparecer repetido', () => {
    const lot = makeLot({ id: 'lot-dup', declaredWeightKg: 50, verifiedWeightKg: 48, status: 'aprovechamiento_confirmado' });
    const impact = computeImpactMetrics({
      reports: [],
      opportunities: [],
      lots: [lot, { ...lot }],
      deliveries: [],
      buyerRequests: [requestPet],
      filters: { dateRange: 'all', zoneCategory: 'all', material: 'all', organization: 'all' },
    });
    expect(impact.lotsRegistered).toBe(1);
    expect(impact.declaredRecoveredKg).toBe(50);
    expect(impact.verifiedRecoveredKg).toBe(48);
    expect(impact.utilizationConfirmedKg).toBe(48);
    expect(impact.economicSimulation.isSimulated).toBe(true);
  });
});
