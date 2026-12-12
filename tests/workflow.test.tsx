import { seedRole, token } from './firebaseFixture';
import { act, renderHook } from '@testing-library/react';
import { it, expect, beforeEach } from 'vitest';
import { DemoRepositoryProvider, useDemoRepository } from '@/services/repository/DemoRepository';
import { persistWorkflow } from '@/services/firebase/firestoreRepository';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  updateDoc,
  setDoc,
  terminate,
} from 'firebase/firestore';

const dispatch = {
  receiverName: 'Ana',
  receiverOrganization: 'Gestor',
  receiverDocsVerified: true,
  dispatchedKg: 30,
  materialState: 'limpio' as const,
  observations: '',
};
const received = { receivedKg: 30, materialState: 'limpio' as const, observations: 'Conforme' };
beforeEach(() => localStorage.clear());
function setup() {
  const { result: r } = renderHook(() => useDemoRepository(), { wrapper: DemoRepositoryProvider });
  const buyerRequestId = r.current.buyerRequests[0]!.id;
  const lotId = r.current.lots[0]!.id;
  const target = { buyerRequestId, lotId };
  const kg = () => r.current.buyerRequests[0]!.committedKg;
  async function recover() {
    const op = await r.current.participateInBuyerRequest({
      buyerRequestId,
      estimatedKg: 30,
      sectorId: 'bocagrande',
      zoneCategory: 'playa',
      coords: { lon: -75.5539, lat: 10.4066 },
    });
    return (await r.current.simulateOpportunityRecovery(op!.id)).createdLot!;
  }
  return { r, kg, target, recover };
}

it('reemplaza el compromiso por el peso real una vez y conserva el historial tras el rechazo', async () => {
  const { r, kg, target, recover } = setup();
  await act(async () => {
    target.lotId = (await recover()).id;
  });
  expect(kg()).toBe(30);
  await act(async () => {
    await r.current.verifyLotByManager({
      lotId: target.lotId,
      verifiedWeightKg: 28.75,
      verifiedMaterial: 'PET',
      verifiedCleanliness: 'limpio',
    });
    const [a, b] = await Promise.all([
      r.current.reserveAtomic(target, dispatch),
      r.current.reserveAtomic(target, dispatch),
    ]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(false);
    expect(await r.current.scheduleDelivery({ ...target, ...dispatch })).toBeNull();
  });
  expect(kg()).toBe(28.75);
  const id = r.current.deliveries[0]!.id;
  await act(async () => {
    expect(await r.current.requestDeliveryCorrection(id, 'Empaque')).toBe(true);
    expect(await r.current.rejectDelivery(id, 'Humedad')).toBe(true);
    expect(await r.current.rejectDelivery(id, 'Humedad')).toBe(false);
  });
  expect(kg()).toBe(0);
  await act(async () => {
    const { delivery } = await r.current.reserveAtomic(target, dispatch);
    expect(await r.current.rejectDelivery(id, 'Anterior')).toBe(false);
    const params = { ...received, deliveryId: delivery!.id };
    expect(await r.current.confirmDeliveryReception(params)).toBe(true);
    expect(await r.current.confirmDeliveryReception(params)).toBe(false);
    expect(await r.current.rejectDelivery(delivery!.id, 'Tardío')).toBe(false);
  });
  expect(r.current.buyerRequests[0]!.fulfilledKg).toBe(30);
  expect(r.current.reservations.map((x) => x.status)).toEqual(['entregada', 'cancelada']);
});

it('mantiene un único propietario de la reserva y distribuye exactamente el peso del consolidado', async () => {
  const { r, target, recover, kg } = setup();
  const group = { buyerRequestId: target.buyerRequestId, consolidationId: '' };
  await act(async () => {
    const lot = await recover();
    const cons = await r.current.createConsolidation({
      buyerRequestId: target.buyerRequestId,
      lotIds: [target.lotId, lot.id],
    });
    expect(cons!.shares.reduce((s, x) => s + x.shareRatio, 0)).toBeCloseTo(1);
    group.consolidationId = cons!.id;
    expect((await r.current.reserveAtomic(target)).ok).toBe(false);
    expect((await r.current.reserveAtomic(group, dispatch)).reservation!.reservedKg).toBe(71.2);
  });
  expect(kg()).toBe(71.2);
  await act(async () => {
    await r.current.rejectDelivery(r.current.deliveries[0]!.id, 'Humedad');
  });
  expect(kg()).toBe(0);
  expect(r.current.lots.every((l) => l.status === 'consolidado' && !l.reservationId)).toBe(true);
  await act(async () => {
    await r.current.verifyLotByManager({
      lotId: target.lotId,
      verifiedWeightKg: 30,
      verifiedMaterial: 'PET',
      verifiedCleanliness: 'limpio',
    });
    const { delivery } = await r.current.reserveAtomic(group, dispatch);
    expect(delivery!.dispatchedKg).toBe(60);
    expect(
      await r.current.confirmDeliveryReception({
        ...received,
        receivedKg: 59.999,
        deliveryId: delivery!.id,
      }),
    ).toBe(true);
  });
  expect(r.current.lots.reduce((sum, l) => sum + l.verifiedWeightKg!, 0)).toBeCloseTo(59.999);
  expect(r.current.consolidations[0]!.status).toBe('entregada');
});

it('enlaza un reporte con una sola operación, un lote y su evidencia', async () => {
  const { r } = setup();
  await act(async () => {
    const rep = await r.current.addReportPoint({
      title: 'Punto',
      coords: { lon: -75.55, lat: 10.4 },
      sectorId: 'bocagrande',
      zoneCategory: 'playa',
      declaredMaterial: 'PET',
      description: 'Botellas',
      mapStatus: 'pendiente',
    });
    expect(rep).toBeTruthy();
  });
  const rep = r.current.reports[0]!;
  await act(async () => {
    const op = await r.current.createOperationFromReport(rep.id);
    expect(await r.current.createOperationFromReport(rep.id)).toBeNull();
    const lot = await r.current.createLot({
      sourceOperationIds: [op!.id],
      buyerRequestId: op!.buyerRequestId,
      sectorId: rep.sectorId,
      coords: rep.coords,
      zoneCategory: rep.zoneCategory,
      declaredMaterial: 'PET',
      declaredWeightKg: 25,
      color: 'Transparente',
      cleanliness: 'limpio',
    });
    expect(lot).toBeTruthy();
    expect((await r.current.simulateOpportunityRecovery(op!.id)).createdLot).toBeNull();
    expect(
      await r.current.addLotEvidence(lot!.id, {
        kind: 'lote',
        label: 'Acopio',
        fileName: 'lote.jpg',
        uploadedBy: 'Mateo',
      }),
    ).toBe(true);
  });
  expect(r.current.lots[0]!.evidence).toHaveLength(1);
  expect(r.current.opportunities[0]!.status).toBe('completada');
  expect(r.current.reports[0]!.reportStatus).toBe('recuperacion_registrada');
});

it.runIf(process.env.FIRESTORE_EMULATOR_HOST)(
  'valida transacciones de reserva, corrección, rechazo y recepción del archivo administrativo contra las reglas reales',
  async () => {
    const { r, target } = setup();
    const port = Number(process.env.FIRESTORE_EMULATOR_HOST!.split(':')[1]);
    const clients = ['ADMINISTRADOR', 'RECUPERADOR', 'GESTOR'].map((role) => {
      const app = initializeApp({ projectId: 'demo-trazaplast' }, role);
      const db = getFirestore(app);
      connectFirestoreEmulator(db, '127.0.0.1', port, { mockUserToken: token(role) });
      return db;
    });
    const [admin, rec, manager] = clients;
    try {
      for (const role of ['ADMINISTRADOR', 'RECUPERADOR', 'GESTOR']) await seedRole(role, role);
      const start = r.current;
      const req = doc(admin!, 'buyerRequests', target.buyerRequestId);
      await setDoc(req, JSON.parse(JSON.stringify(start.buyerRequests[0])));
      const lot = start.lots[0]!;
      lot.ownerUid = 'RECUPERADOR';
      lot.publicToken = 'trzp-pub-' + 'a'.repeat(32);
      lot.code = 'TP-' + Math.floor(1000000 + Math.random() * 9000000);
      await setDoc(doc(admin!, 'lots', lot.id), JSON.parse(JSON.stringify(lot)));
      await setDoc(doc(admin!, 'lotCodes', lot.code), { lotId: lot.id });
      async function step(role: typeof admin, action: () => Promise<unknown>) {
        const before = r.current;
        await act(async () => {
          await action();
        });
        await persistWorkflow(before, r.current, role!);
      }
      await expect(getDoc(doc(rec!, 'buyerRequests', target.buyerRequestId))).rejects.toMatchObject(
        { code: 'permission-denied' },
      );
      await step(admin, () => r.current.reserveAtomic(target, dispatch));
      const first = r.current.deliveries[0]!.id;
      await expect(persistWorkflow(start, r.current, admin!)).rejects.toThrow(/cambiaron/);
      await step(admin, () => r.current.requestDeliveryCorrection(first, 'Secar'));
      await step(admin, () => r.current.rejectDelivery(first, 'Humedad'));
      expect((await getDoc(req)).data()!.committedKg).toBe(0);
      expect((await getDoc(doc(admin!, 'lots', lot.id))).data()!.reservationId).toBeUndefined();
      await step(admin, () => r.current.reserveAtomic(target, dispatch));
      const deliveryId = r.current.deliveries[0]!.id;
      await step(admin, () => r.current.confirmDeliveryReception({ ...received, deliveryId }));
      await step(admin, () =>
        r.current.confirmUtilization({ deliveryId, evidenceFileName: 'certificado.pdf' }),
      );
      expect((await getDoc(req)).data()!.fulfilledKg).toBe(30);
      expect((await getDoc(doc(admin!, 'publicPassports', lot.publicToken))).data()!.status).toBe(
        'aprovechamiento_confirmado',
      );
      const buyerRequestId = target.buyerRequestId;
      const ids: string[] = [];
      for (const estimatedKg of [11, 22]) {
        await step(admin, () =>
          r.current.participateInBuyerRequest({
            buyerRequestId,
            estimatedKg,
            sectorId: 'bocagrande',
            zoneCategory: 'playa',
            coords: lot.coords,
          }),
        );
        await step(admin, () =>
          r.current.simulateOpportunityRecovery(r.current.opportunities[0]!.id),
        );
        ids.push(r.current.lots[0]!.id);
      }
      const committed = (await getDoc(req)).data()!.committedKg;
      await step(admin, () => r.current.createConsolidation({ buyerRequestId, lotIds: ids }));
      const group = { buyerRequestId, consolidationId: r.current.consolidations[0]!.id };
      await step(admin, () => r.current.reserveAtomic(group, dispatch));
      expect((await getDoc(req)).data()!.committedKg).toBe(committed);
      await step(admin, () => r.current.rejectDelivery(r.current.deliveries[0]!.id, 'Humedad'));
      expect((await getDoc(req)).data()!.committedKg).toBeCloseTo(committed - 33);
      for (const id of ids) {
        const { status, reservationId } = (await getDoc(doc(admin!, 'lots', id))).data()!;
        expect(status).toBe('consolidado');
        expect(reservationId).toBeUndefined();
      }
      await step(admin, () => r.current.reserveAtomic(group, dispatch));
      await step(admin, () =>
        r.current.confirmDeliveryReception({
          ...received,
          deliveryId: r.current.deliveries[0]!.id,
        }),
      );
      expect((await getDoc(req)).data()!.fulfilledKg).toBe(60);
      await expect(
        updateDoc(doc(manager!, 'buyerRequests', target.buyerRequestId), { fulfilledKg: 100 }),
      ).rejects.toMatchObject({ code: 'permission-denied' });
    } finally {
      await Promise.all(
        clients.map(async (db) => {
          await terminate(db);
          await deleteApp(db.app);
        }),
      );
    }
  },
  30000,
);
