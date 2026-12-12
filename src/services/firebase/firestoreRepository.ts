import { applyDeterministicVisionRules } from '@/domain/vision/visionSchema';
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
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { buildPublicPassport, type PublicPassportView } from '@/domain/passport/publicPassport';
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
  profile: { uid: string; role: string },
  onUpdate: (patch: Partial<FirestoreLiveData>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const services = getFirebaseServices();
  if (!services) return () => {};
  const { db } = services;

  const subs: Unsubscribe[] = [];

  const watch = <T>(colName: string, orderField: string, key: keyof FirestoreLiveData) => {
    const ownReports = key === 'reports' && profile.role !== 'ADMINISTRADOR';
    const owned = ['inspections','lots'].includes(key) && profile.role !== 'ADMINISTRADOR';
    const q = query(
      collection(db, colName),
      ownReports
        ? where('reportedByUid', '==', profile.uid)
        : owned
          ? where('ownerUid', '==', profile.uid)
          : orderBy(orderField, 'desc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          if (key === 'inspections' && data.originalOutput) {
            const inspection = applyDeterministicVisionRules({
              raw: data.originalOutput,
              id: d.id,
              mode: data.mode,
              provider: 'gemini',
              createdAt: data.createdAt,
              consentAccepted: true,
            });
            return { ...inspection, humanReview: data.humanReview } as T;
          }
          return { ...data, id: d.id } as T;
        });

        onUpdate({ [key]: items } as Partial<FirestoreLiveData>);
      },
      (err) => onError?.(err),
    );
    subs.push(unsub);
  };

  watch<CitizenReport>('reports', 'reportedAt', 'reports');
  watch<VisionInspection>('inspections', 'createdAt', 'inspections');
  if (['CIUDADANO', 'GENERADOR', 'ALIADO'].includes(profile.role))
    return () => subs.forEach((stop) => stop());
  watch<MaterialLot>('lots', 'createdAt', 'lots');
  if (profile.role !== 'ADMINISTRADOR') return () => subs.forEach((stop) => stop());
  watch<BuyerRequest>('buyerRequests', 'createdAt', 'buyerRequests');
  watch<RecoveryOperation>('recoveryOperations', 'createdAt', 'opportunities');

  watch<LotConsolidation>('lotConsolidations', 'createdAt', 'consolidations');
  watch<Reservation>('reservations', 'createdAt', 'reservations');
  watch<DeliveryRecord>('deliveries', 'createdAt', 'deliveries');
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

// Compara también los campos anidados sin depender del orden de las claves de Firestore.
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}

const collections = {
  reports: 'reports',
  buyerRequests: 'buyerRequests',
  opportunities: 'recoveryOperations',
  lots: 'lots',
  consolidations: 'lotConsolidations',
  deliveries: 'deliveries',
  reservations: 'reservations',
  costs: 'recovererCosts',
} as const;

// Los comandos se calculan sobre una instantánea. Si otro cliente la cambió,
// se descarta el comando completo en lugar de aplicar cifras obsoletas.
export async function persistWorkflow(
  before: FirestoreLiveData,
  after: FirestoreLiveData,
  db: Firestore | undefined = getFirebaseServices()?.db,
) {
  if (!db) throw new Error('Firebase no disponible');
  const changes: { collection: string; prior?: { id: string }; next: { id: string } }[] = [];
  for (const key of Object.keys(collections) as (keyof typeof collections)[]) {
    const prior = new Map<string, { id: string }>(before[key].map((row) => [row.id, row]));
    for (const next of after[key]) {
      if (next !== prior.get(next.id)) {
        changes.push({ collection: collections[key], prior: prior.get(next.id), next });
      }
    }
  }
  if (!changes.length) return;
  await runTransaction(db, async (tx) => {
    const refs = changes.map((c) => doc(db, c.collection, c.next.id));
    const snapshots = await Promise.all(
      refs.map((ref, i) =>
        changes[i]?.collection === 'reports' && !changes[i]?.prior ? null : tx.get(ref),
      ),
    );
    // Dos clientes pueden calcular el mismo correlativo antes de recibir la actualización.
    const newLots = changes
      .filter((c) => c.collection === 'lots' && !c.prior)
      .map((c) => c.next as MaterialLot);
    const codes = await Promise.all(newLots.map((l) => tx.get(doc(db, 'lotCodes', l.code))));
    if (codes.some((c) => c.exists()))
      throw new Error('Código ya utilizado. Actualiza e intenta de nuevo.');
    for (const [index, code] of codes.entries()) tx.set(code.ref, { lotId: newLots[index]!.id });
    for (const [i, change] of changes.entries()) {
      const snapshot = snapshots[i];
      if (!snapshot) continue;
      if (
        snapshot.exists() !== Boolean(change.prior) ||
        (snapshot.exists() &&
          canonical({ ...snapshot.data(), id: snapshot.id }) !== canonical(change.prior))
      ) {
        throw new Error('Los datos cambiaron. Revisa la operación y vuelve a intentar.');
      }
    }
    for (const [i, change] of changes.entries()) {
      // Reemplazo completo tras comparar la versión, para borrar referencias canceladas.
      tx.set(refs[i]!, stripUndefined(change.next));
      if (change.collection !== 'lots') continue;
      const lot = change.next as MaterialLot;
      const delivery = after.deliveries.find(
        (d) =>
          d.status !== 'rechazada' &&
          (lot.reservationId
            ? d.reservationId === lot.reservationId
            : d.lotId === lot.id ||
              (lot.consolidationId && d.consolidationId === lot.consolidationId)),
      );
      const buyerRequest = after.buyerRequests.find((r) => r.id === lot.buyerRequestId);
      const view = buildPublicPassport({ lot, delivery, buyerRequest });
      tx.set(doc(db, 'publicPassports', view.publicToken), stripUndefined(view));
    }
  });
}
