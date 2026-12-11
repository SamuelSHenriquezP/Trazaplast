import { describe, expect, it } from 'vitest';
import {
  calculateGrossIncomeCop,
  calculateRecovererEconomics,
  calculateThreePillarsSummary,
} from '@/domain/economics/economics';
import type {
  BuyerRequest,
  DeliveryRecord,
  LotConsolidation,
  MaterialLot,
} from '@/types/domain';

const mockReq: BuyerRequest = {
  id: 'req-1',
  code: 'DEM-001',
  buyerOrganizationId: 'org-1',
  buyerName: 'Industria Demo',
  materialCatalogId: 'pet_clear_bottle',
  materialLabel: 'PET transparente',
  requirements: [],
  targetQuantityKg: 200,
  minBatchKg: 40,
  frequency: 'semanal',
  pricePerKgCop: 1500,
  isPriceDemoReference: true,
  deliveryPoint: {
    name: 'Acopio Norte',
    sectorId: 'bocagrande',
    zoneCategory: 'playa',
    coords: { lon: -75.55, lat: 10.41 },
    schedule: 'L-V',
    conditions: 'Limpio',
  },
  committedKg: 60,
  fulfilledKg: 100,
  status: 'en_cumplimiento',
  isDemo: true,
  createdAt: '2026-12-10T00:00:00Z',
};

describe('Cálculos económicos (bruto, neto y 3 pilares)', () => {
  it('calcula ingreso bruto estimado con aviso explícito de costos operativos', () => {
    const res = calculateGrossIncomeCop(40, 1500);
    expect(res.grossCop).toBe(60000);
    expect(res.disclaimer.toLowerCase()).toContain('costos operativos');
  });

  it('separa ingresos estimados, acordados, confirmados y descuenta costos en el neto', () => {
    const lots: MaterialLot[] = [
      {
        id: 'l-1',
        code: 'TP-00001',
        publicToken: 'tok-1',
        sourceOperationIds: [],
        buyerRequestId: 'req-1',
        sectorId: 'bocagrande',
        zoneCategory: 'playa',
        coords: { lon: -75.55, lat: 10.41 },
        declaredMaterial: 'PET',
        color: 'Transparente',
        declaredWeightKg: 20,
        status: 'disponible',
        responsibleName: 'Ana',
        isDemo: true,
        createdAt: '2026-12-10T00:00:00Z',
      },
      {
        id: 'l-2',
        code: 'TP-00002',
        publicToken: 'tok-2',
        sourceOperationIds: [],
        buyerRequestId: 'req-1',
        sectorId: 'bocagrande',
        zoneCategory: 'playa',
        coords: { lon: -75.55, lat: 10.41 },
        declaredMaterial: 'PET',
        color: 'Transparente',
        declaredWeightKg: 30,
        status: 'reservado',
        responsibleName: 'Ana',
        isDemo: true,
        createdAt: '2026-12-10T00:00:00Z',
      },
      {
        id: 'l-3',
        code: 'TP-00003',
        publicToken: 'tok-3',
        sourceOperationIds: [],
        buyerRequestId: 'req-1',
        sectorId: 'bocagrande',
        zoneCategory: 'playa',
        coords: { lon: -75.55, lat: 10.41 },
        declaredMaterial: 'PET',
        verifiedWeightKg: 40,
        color: 'Transparente',
        declaredWeightKg: 42,
        status: 'aprovechamiento_confirmado',
        responsibleName: 'Ana',
        isDemo: true,
        createdAt: '2026-12-10T00:00:00Z',
      },
    ];

    const summary = calculateRecovererEconomics({
      lots,
      opportunities: [],
      reservations: [],
      deliveries: [],
      buyerRequests: [mockReq],
      costs: [
        {
          id: 'c-1',
          category: 'transporte',
          amountCop: 15000,
          note: 'Motocarro',
          createdAt: '2026-12-10T00:00:00Z',
        },
      ],
    });

    expect(summary.estimatedGrossCop).toBe(30000);
    expect(summary.agreedGrossCop).toBe(45000);
    expect(summary.confirmedGrossCop).toBe(60000);
    expect(summary.totalCostsCop).toBe(15000);
    expect(summary.estimatedNetCop).toBe(120000);
  });

  it('distribuye proporcionalmente el ingreso bruto en entregas consolidadas y marca la simulación comunitaria', () => {
    const delivery: DeliveryRecord = {
      id: 'del-1',
      code: 'ENT-0001',
      buyerRequestId: 'req-1',
      consolidationId: 'cons-1',
      deliveryResponsible: 'Equipo',
      receiverName: 'Carlos',
      receiverOrganization: 'EcoGestor',
      receiverDocsVerified: true,
      date: '2026-12-11T00:00:00Z',
      dispatchedKg: 100,
      receivedKg: 100,
      materialState: 'limpio',
      evidence: [],
      observations: '',
      status: 'recibida',
      createdAt: '2026-12-11T00:00:00Z',
    };
    const cons: LotConsolidation = {
      id: 'cons-1',
      code: 'CONS-001',
      buyerRequestId: 'req-1',
      lotIds: ['l-1', 'l-2'],
      shares: [
        { lotId: 'l-1', lotCode: 'TP-00001', responsibleName: 'Ana', kg: 60, shareRatio: 0.6 },
        { lotId: 'l-2', lotCode: 'TP-00002', responsibleName: 'Luis', kg: 40, shareRatio: 0.4 },
      ],
      totalDeclaredKg: 100,
      totalVerifiedKg: 100,
      status: 'entregada',
      createdAt: '2026-12-11T00:00:00Z',
    };

    const pillars = calculateThreePillarsSummary({
      delivery,
      buyerRequest: mockReq,
      consolidation: cons,
    });

    expect(pillars.recovererGrossCop).toBe(150000);
    expect(pillars.proportionalShares[0]?.grossCop).toBe(90000);
    expect(pillars.proportionalShares[1]?.grossCop).toBe(60000);
    expect(pillars.communitySimulation.isSimulated).toBe(true);
    expect(pillars.communitySimulation.totalSimulatedReturnCop).toBe(15000);
  });
});
