import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DemoRepositoryProvider, useDemoRepository } from '@/services/repository/DemoRepository';

describe('Invariantes transaccionales del DemoRepository', () => {
  it('impide dobles reservas atómicas y bloquea confirmar aprovechamiento sin evidencia', async () => {
    window.localStorage.clear();
    const { result } = renderHook(() => useDemoRepository(), {
      wrapper: DemoRepositoryProvider,
    });

    const reqId = result.current.buyerRequests[0]!.id;
    const lotId = result.current.lots[0]!.id;

    // 1. Primera reserva atómica debe tener éxito
    let firstReserve = { ok: false };
    await act(async () => {
      firstReserve = await result.current.reserveAtomic({ buyerRequestId: reqId, lotId });
    });
    expect(firstReserve.ok).toBe(true);

    // 2. Segunda reserva sobre el mismo lote debe ser bloqueada
    let secondReserve: { ok: boolean; error?: string } = { ok: true };
    await act(async () => {
      secondReserve = await result.current.reserveAtomic({ buyerRequestId: reqId, lotId });
    });
    expect(secondReserve.ok).toBe(false);
    expect(secondReserve.error).toContain('Doble reserva bloqueada');

    // 3. Programar y confirmar recepción de entrega
    let deliveryId = '';
    await act(async () => {
      const del = await result.current.scheduleDelivery({
        buyerRequestId: reqId,
        lotId,
        receiverName: 'Carlos',
        receiverOrganization: 'EcoGestor',
        receiverDocsVerified: true,
        dispatchedKg: 41.2,
        materialState: 'limpio',
        observations: 'Despacho test',
      });
      deliveryId = del?.id ?? '';
    });
    expect(deliveryId).not.toBe('');

    await act(async () => {
      await result.current.confirmDeliveryReception({
        deliveryId,
        receivedKg: 41,
        materialState: 'limpio',
        observations: 'Conforme',
      });
    });

    // 4. Confirmar aprovechamiento SIN evidencia debe fallar estrictamente
    let utilWithoutEv: { ok: boolean; error?: string } = { ok: true };
    await act(async () => {
      utilWithoutEv = await result.current.confirmUtilization({
        deliveryId,
        evidenceFileName: '',
      });
    });
    expect(utilWithoutEv.ok).toBe(false);
    expect(utilWithoutEv.error?.toLowerCase()).toContain('evidencia');

    // 5. Confirmar aprovechamiento CON evidencia debe tener éxito
    let utilWithEv: { ok: boolean; error?: string } = { ok: false };
    await act(async () => {
      utilWithEv = await result.current.confirmUtilization({
        deliveryId,
        evidenceFileName: 'soporte-molienda.pdf',
      });
    });
    expect(utilWithEv.ok).toBe(true);
  });

  it('al rechazar una entrega cancela la reserva activa, libera committedKg y permite volver a reservar', async () => {
    window.localStorage.clear();
    const { result } = renderHook(() => useDemoRepository(), {
      wrapper: DemoRepositoryProvider,
    });

    const reqId = result.current.buyerRequests[0]!.id;
    const lotId = result.current.lots[0]!.id;
    const initialCommitted = result.current.buyerRequests[0]!.committedKg;

    await act(async () => {
      const r = await result.current.reserveAtomic({ buyerRequestId: reqId, lotId });
      expect(r.ok).toBe(true);
    });

    const committedAfterReserve = result.current.buyerRequests.find(
      (r) => r.id === reqId,
    )!.committedKg;
    expect(committedAfterReserve).toBeGreaterThan(initialCommitted);

    let deliveryId = '';
    await act(async () => {
      const del = await result.current.scheduleDelivery({
        buyerRequestId: reqId,
        lotId,
        receiverName: 'Carlos',
        receiverOrganization: 'EcoGestor',
        receiverDocsVerified: true,
        dispatchedKg: 41.2,
        materialState: 'limpio',
        observations: 'Despacho prueba rechazo',
      });
      deliveryId = del?.id ?? '';
    });

    await act(async () => {
      await result.current.rejectDelivery(deliveryId, 'Humedad excesiva en sacos');
    });

    const updatedLot = result.current.lots.find((l) => l.id === lotId)!;
    const committedAfterReject = result.current.buyerRequests.find(
      (r) => r.id === reqId,
    )!.committedKg;
    expect(updatedLot.status).toBe('disponible');
    expect(committedAfterReject).toBe(initialCommitted);

    // Debe permitir volver a reservar el lote una vez corregido
    let reReserve = { ok: false };
    await act(async () => {
      reReserve = await result.current.reserveAtomic({ buyerRequestId: reqId, lotId });
    });
    expect(reReserve.ok).toBe(true);
  });

  it('evita doble conteo de committedKg al completar una participación y genera códigos TP secuenciales únicos', async () => {
    window.localStorage.clear();
    const { result } = renderHook(() => useDemoRepository(), {
      wrapper: DemoRepositoryProvider,
    });

    const reqId = result.current.buyerRequests[0]!.id;
    const beforeCommitted = result.current.buyerRequests[0]!.committedKg;

    let opId = '';
    await act(async () => {
      const op = await result.current.participateInBuyerRequest({
        buyerRequestId: reqId,
        estimatedKg: 30,
        sectorId: 'bocagrande',
        zoneCategory: 'playa',
        coords: { lon: -75.5539, lat: 10.4066 },
      });
      opId = op?.id ?? '';
    });
    expect(result.current.buyerRequests.find((r) => r.id === reqId)!.committedKg).toBe(
      beforeCommitted + 30,
    );

    let createdCode = '';
    await act(async () => {
      const { createdLot } = await result.current.simulateOpportunityRecovery(opId);
      createdCode = createdLot?.code ?? '';
    });
    // No debe sumar 30 kg otra vez
    expect(result.current.buyerRequests.find((r) => r.id === reqId)!.committedKg).toBe(
      beforeCommitted + 30,
    );
    expect(createdCode).toMatch(/^TP-\d{5}$/);
    const allCodes = result.current.lots.map((l) => l.code);
    expect(new Set(allCodes).size).toBe(allCodes.length);
  });
});
