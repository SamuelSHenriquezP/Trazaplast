import { describe, expect, it } from 'vitest';
import { computeZoneActivity } from '@/domain/geo/zoneMetrics';
import {
  INITIAL_BUYER_REQUESTS,
  INITIAL_LOTS,
  INITIAL_OPPORTUNITIES,
  INITIAL_REPORTS,
} from '@/services/repository/demoSeed';
import type {
  BuyerRequest,
  CitizenReport,
  MaterialLot,
  RecoveryOperation,
} from '@/types/domain';

describe('Métricas reactivas por zona (computeZoneActivity)', () => {
  it('inicia sin datos inventados en el estado base de la aplicación', () => {
    expect(INITIAL_BUYER_REQUESTS).toHaveLength(0);
    expect(INITIAL_REPORTS).toHaveLength(0);
    expect(INITIAL_OPPORTUNITIES).toHaveLength(0);
    expect(INITIAL_LOTS).toHaveLength(0);

    const emptyZone = computeZoneActivity({
      zoneId: 'bocagrande',
      buyerRequests: INITIAL_BUYER_REQUESTS,
      opportunities: INITIAL_OPPORTUNITIES,
      reports: INITIAL_REPORTS,
      lots: INITIAL_LOTS,
    });

    expect(emptyZone.declaredRecoveredKg).toBe(0);
    expect(emptyZone.verifiedRecoveredKg).toBe(0);
    expect(emptyZone.activeDemandCount).toBe(0);
    expect(emptyZone.openOpportunitiesCount).toBe(0);
    expect(emptyZone.reportsCount).toBe(0);
  });

  it('separa peso declarado vs verificado, evita doble conteo y no suma reportes como kg recuperados', () => {
    const req: BuyerRequest = {
      id: 'req-test',
      code: 'DEM-TEST',
      buyerOrganizationId: 'org-test',
      buyerName: 'Comprador Test',
      materialCatalogId: 'pet_clear_bottle',
      materialLabel: 'PET',
      requirements: [],
      targetQuantityKg: 200,
      minBatchKg: 40,
      frequency: 'semanal',
      pricePerKgCop: 1500,
      isPriceDemoReference: false,
      deliveryPoint: {
        name: 'Punto Test',
        sectorId: 'bocagrande',
        zoneCategory: 'playa',
        coords: { lon: -75.5539, lat: 10.4065 },
        schedule: 'L-V',
        conditions: 'Limpio',
      },
      committedKg: 0,
      fulfilledKg: 50,
      status: 'abierta',
      isDemo: false,
      createdAt: '2026-12-11T00:00:00Z',
    };

    const op: RecoveryOperation = {
      id: 'op-test',
      code: 'OP-TEST',
      title: 'Operación Test',
      buyerRequestId: 'req-test',
      sectorId: 'bocagrande',
      zoneCategory: 'playa',
      coords: { lon: -75.5539, lat: 10.4065 },
      priority: 'alta',
      expectedMaterial: 'PET',
      estimatedKg: 30,
      pricePerKgCop: 1500,
      status: 'disponible',
      observations: '',
      isDemo: false,
      createdAt: '2026-12-11T00:00:00Z',
    };

    const rep: CitizenReport = {
      id: 'rep-test',
      code: 'REP-TEST',
      title: 'Reporte Test',
      sectorId: 'bocagrande',
      zoneCategory: 'playa',
      coords: { lon: -75.5539, lat: 10.4065 },
      declaredMaterial: 'PET',
      description: '',
      mapStatus: 'pendiente',
      reportStatus: 'reportado',
      reportedAt: '2026-12-11T00:00:00Z',
      isDemo: false,
    };

    const lot: MaterialLot = {
      id: 'lot-test-1',
      code: 'LOT-TEST-1',
      publicToken: 'tok-test-1',
      sourceOperationIds: ['op-test'],
      sectorId: 'bocagrande',
      zoneCategory: 'playa',
      coords: { lon: -75.5539, lat: 10.4065 },
      declaredMaterial: 'PET',
      verifiedMaterial: 'PET',
      color: 'Transparente',
      declaredWeightKg: 64,
      verifiedWeightKg: 62,
      responsibleName: 'Responsable Test',
      status: 'entregado',
      isDemo: false,
      createdAt: '2026-12-11T00:00:00Z',
    };

    const result = computeZoneActivity({
      zoneId: 'bocagrande',
      buyerRequests: [req],
      opportunities: [op],
      reports: [rep],
      lots: [lot, { ...lot }], // duplicated lot ID must not double-count
    });

    expect(result.reportsCount).toBe(1);
    expect(result.openOpportunitiesCount).toBe(1);
    expect(result.activeDemandTargetKg).toBe(150);
    expect(result.lotsCount).toBe(1);
    expect(result.declaredRecoveredKg).toBe(64);
    expect(result.verifiedRecoveredKg).toBe(62);
  });
});
