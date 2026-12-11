import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  buildPublicPassport,
  type PublicPassportView,
} from '@/domain/passport/publicPassport';
import type {
  BuyerRequest,
  CitizenReport,
  DeliveryRecord,
  LotConsolidation,
  MaterialLot,
  RecovererCostEntry,
  RecoveryOperation,
  Reservation,
  VisionInspection,
} from '@/types/domain';
import { getFirebaseServices } from './firebaseConfig';

export interface FirestoreLiveData {
  buyerRequests: BuyerRequest[];
  reports: CitizenReport[];
  opportunities: RecoveryOperation[];
  lots: MaterialLot[];
  consolidations: LotConsolidation[];
  reservations: Reservation[];
  deliveries: DeliveryRecord[];
  inspections: VisionInspection[];
  costs: RecovererCostEntry[];
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

/**
 * Suscribe en tiempo real a todas las colecciones operativas de Cloud Firestore.
 */
export function subscribeFirestoreCollections(
  onUpdate: (patch: Partial<FirestoreLiveData>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const services = getFirebaseServices();
  if (!services) return () => {};
  const { db } = services;

  const subs: Unsubscribe[] = [];

  const watch = <T,>(
    colName: string,
    orderField: string,
    key: keyof FirestoreLiveData,
  ) => {
    const q = query(collection(db, colName), orderBy(orderField, 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
        onUpdate({ [key]: items } as Partial<FirestoreLiveData>);
      },
      (err) => onError?.(err),
    );
    subs.push(unsub);
  };

  watch<BuyerRequest>('buyerRequests', 'createdAt', 'buyerRequests');
  watch<CitizenReport>('reports', 'reportedAt', 'reports');
  watch<RecoveryOperation>('recoveryOperations', 'createdAt', 'opportunities');
  watch<MaterialLot>('lots', 'createdAt', 'lots');
  watch<LotConsolidation>('lotConsolidations', 'createdAt', 'consolidations');
  watch<Reservation>('reservations', 'createdAt', 'reservations');
  watch<DeliveryRecord>('deliveries', 'createdAt', 'deliveries');
  watch<VisionInspection>('inspections', 'createdAt', 'inspections');
  watch<RecovererCostEntry>('recovererCosts', 'createdAt', 'costs');

  return () => {
    for (const u of subs) u();
  };
}

export async function saveDocument(colName: string, id: string, data: object): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await setDoc(doc(services.db, colName, id), stripUndefined(data), { merge: true });
}

export async function patchDocument(colName: string, id: string, data: object): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await updateDoc(doc(services.db, colName, id), stripUndefined(data));
}

export async function removeDocument(colName: string, id: string): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await deleteDoc(doc(services.db, colName, id));
}

/**
 * Publica o actualiza el pasaporte público estrictamente sanitizado en /publicPassports/{publicToken}.
 */
export async function syncPublicPassportDoc(params: {
  lot: MaterialLot;
  delivery?: DeliveryRecord | null;
  buyerRequest?: BuyerRequest | null;
}): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  const view = buildPublicPassport(params);
  await setDoc(
    doc(services.db, 'publicPassports', view.publicToken),
    stripUndefined(view),
  );
}

/**
 * Lee un pasaporte público directamente desde /publicPassports/{publicToken}
 * (funciona sin sesión iniciada al escanear un código QR).
 */
export async function fetchPublicPassportFromFirestore(
  publicToken: string,
): Promise<PublicPassportView | null> {
  const services = getFirebaseServices();
  if (!services) return null;
  const snap = await getDoc(doc(services.db, 'publicPassports', publicToken));
  if (!snap.exists()) return null;
  return snap.data() as PublicPassportView;
}

/**
 * Transacción atómica real en Cloud Firestore para impedir dobles reservas concurrentes.
 */
export async function reserveAtomicInFirestore(params: {
  reservation: Reservation;
  buyerRequestId: string;
  lotId?: string;
  consolidationId?: string;
  affectedLotIds: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const services = getFirebaseServices();
  if (!services) return { ok: true };
  const { db } = services;

  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'buyerRequests', params.buyerRequestId);
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('Solicitud industrial no encontrada en Firestore.');
      }

      if (params.lotId) {
        const lotRef = doc(db, 'lots', params.lotId);
        const lotSnap = await tx.get(lotRef);
        if (!lotSnap.exists()) throw new Error('Lote no encontrado en Firestore.');
        const status = (lotSnap.data() as MaterialLot).status;
        if (
          status === 'reservado' ||
          status === 'entregado' ||
          status === 'aprovechamiento_confirmado'
        ) {
          throw new Error('Doble reserva bloqueada: este lote ya fue reservado o entregado.');
        }
        tx.update(lotRef, {
          status: 'reservado',
          buyerRequestId: params.buyerRequestId,
          reservationId: params.reservation.id,
        });
      }

      if (params.consolidationId) {
        const consRef = doc(db, 'lotConsolidations', params.consolidationId);
        const consSnap = await tx.get(consRef);
        if (!consSnap.exists()) throw new Error('Consolidado no encontrado en Firestore.');
        const status = (consSnap.data() as LotConsolidation).status;
        if (
          status === 'reservada' ||
          status === 'entregada' ||
          status === 'aprovechamiento_confirmado'
        ) {
          throw new Error('Doble reserva bloqueada: este consolidado ya fue reservado.');
        }
        tx.update(consRef, {
          status: 'reservada',
          reservationId: params.reservation.id,
        });
        for (const lid of params.affectedLotIds) {
          tx.update(doc(db, 'lots', lid), {
            status: 'reservado',
            reservationId: params.reservation.id,
          });
        }
      }

      const prevCommitted = Number((reqSnap.data() as BuyerRequest).committedKg ?? 0);
      tx.update(reqRef, {
        committedKg: prevCommitted + params.reservation.reservedKg,
        status: 'en_cumplimiento',
      });
      tx.set(doc(db, 'reservations', params.reservation.id), stripUndefined(params.reservation));
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error en transacción atómica de reserva.',
    };
  }
}

/**
 * Escritura atómica en lote al confirmar recepción de entrega en Firestore.
 */
export async function commitDeliveryReceptionBatch(params: {
  delivery: DeliveryRecord;
  updatedBuyerRequest?: BuyerRequest;
  updatedConsolidation?: LotConsolidation;
  updatedLots: MaterialLot[];
}): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  const batch = writeBatch(services.db);

  batch.set(
    doc(services.db, 'deliveries', params.delivery.id),
    stripUndefined(params.delivery),
    { merge: true },
  );

  if (params.updatedBuyerRequest) {
    batch.set(
      doc(services.db, 'buyerRequests', params.updatedBuyerRequest.id),
      stripUndefined(params.updatedBuyerRequest),
      { merge: true },
    );
  }

  if (params.updatedConsolidation) {
    batch.set(
      doc(services.db, 'lotConsolidations', params.updatedConsolidation.id),
      stripUndefined(params.updatedConsolidation),
      { merge: true },
    );
  }

  for (const lot of params.updatedLots) {
    batch.set(doc(services.db, 'lots', lot.id), stripUndefined(lot), { merge: true });
    const pub = buildPublicPassport({
      lot,
      delivery: params.delivery,
      buyerRequest: params.updatedBuyerRequest ?? null,
    });
    batch.set(doc(services.db, 'publicPassports', pub.publicToken), stripUndefined(pub));
  }

  await batch.commit();
}
