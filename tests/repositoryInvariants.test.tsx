import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  DemoRepositoryProvider,
  useDemoRepository,
} from '@/services/repository/DemoRepository';

describe('Invariantes transaccionales del DemoRepository', () => {
  it('impide dobles reservas atómicas y bloquea confirmar aprovechamiento sin evidencia', () => {
    window.localStorage.clear();
    const { result } = renderHook(() => useDemoRepository(), {
      wrapper: DemoRepositoryProvider,
    });

    const reqId = result.current.buyerRequests[0]!.id;
    const lotId = result.current.lots[0]!.id;

    // 1. Primera reserva atómica debe tener éxito
    let firstReserve = { ok: false };
    act(() => {
      firstReserve = result.current.reserveAtomic({ buyerRequestId: reqId, lotId });
    });
    expect(firstReserve.ok).toBe(true);

    // 2. Segunda reserva sobre el mismo lote debe ser bloqueada
    let secondReserve: { ok: boolean; error?: string } = { ok: true };
    act(() => {
      secondReserve = result.current.reserveAtomic({ buyerRequestId: reqId, lotId });
    });
    expect(secondReserve.ok).toBe(false);
    expect(secondReserve.error).toContain('Doble reserva bloqueada');

    // 3. Programar y confirmar recepción de entrega
    let deliveryId = '';
    act(() => {
      const del = result.current.scheduleDelivery({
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

    act(() => {
      result.current.confirmDeliveryReception({
        deliveryId,
        receivedKg: 41,
        materialState: 'limpio',
        observations: 'Conforme',
      });
    });

    // 4. Confirmar aprovechamiento SIN evidencia debe fallar estrictamente
    let utilWithoutEv: { ok: boolean; error?: string } = { ok: true };
    act(() => {
      utilWithoutEv = result.current.confirmUtilization({
        deliveryId,
        evidenceFileName: '',
      });
    });
    expect(utilWithoutEv.ok).toBe(false);
    expect(utilWithoutEv.error?.toLowerCase()).toContain('evidencia');

    // 5. Confirmar aprovechamiento CON evidencia debe tener éxito
    let utilWithEv: { ok: boolean; error?: string } = { ok: false };
    act(() => {
      utilWithEv = result.current.confirmUtilization({
        deliveryId,
        evidenceFileName: 'soporte-molienda.pdf',
      });
    });
    expect(utilWithEv.ok).toBe(true);
  });
});
