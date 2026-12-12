import { allocateShares } from '@/domain/economics/allocation';
import { isPresentation } from '@/presentation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUserProfile } from '@/services/firebase/authService';
import { isFirebaseConfigured } from '@/services/firebase/environment';
const firestore = () => import('@/services/firebase/firestoreRepository');
const storage = () => import('@/services/firebase/storageService');
import type {
  BuyerRequest,
  CitizenReport,
  CleanlinessState,
  Coordinates,
  DeliveryRecord,
  DemoUser,
  LotConsolidation,
  LotEvidence,
  LotEvent,
  MaterialLot,
  RecovererCostEntry,
  RecoveryOperation,
  RequestFrequency,
  Reservation,
  UserRole,
  VisionHumanReview,
  VisionInspection,
  ZoneCategory,
} from '@/types/domain';
import {
  DEMO_USERS,
  INITIAL_LOTS,
  INITIAL_REPORTS,
  RELOOP_DEMO_BUYER_REQUESTS,
  RELOOP_DEMO_OPPORTUNITIES,
} from './demoSeed';

interface DemoRepositoryState {
  currentRole: UserRole;
  currentUser: DemoUser;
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

export interface NewReportPointInput {
  title: string;
  coords: Coordinates;
  sectorId: string;
  zoneCategory: ZoneCategory;
  declaredMaterial: string;
  description: string;
  mapStatus: CitizenReport['mapStatus'];
  photoDataUrl?: string;
  photoConsent?: boolean;
  aiInspectionId?: string;
  aiSummary?: string;
  aiMaterial?: string;
  aiRecommendation?: string;
  aiSimulated?: boolean;
}

export interface NewBuyerRequestInput {
  buyerName: string;
  materialCatalogId: string;
  materialLabel: string;
  color: string;
  presentation: string;
  cleanlinessRequired: 'limpio' | 'requiere_limpieza' | 'cualquiera';
  requirements: string[];
  targetQuantityKg: number;
  minBatchKg: number;
  frequency: RequestFrequency;
  pricePerKgCop: number;
  isPriceDemoReference: boolean;
  deliveryPointName: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  schedule: string;
  conditions: string;
}

export interface NewLotInput {
  sourceOperationIds?: string[];
  buyerRequestId?: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  materialCatalogId?: string;
  declaredMaterial: string;
  color: string;
  presentation?: string;
  cleanliness: CleanlinessState;
  declaredWeightKg: number;
  pricePerKgCop?: number;
  evidencePhotoUrl?: string;
  evidenceFileName?: string;
  hasRiskFlag?: boolean;
}

interface ReservationTarget {
  buyerRequestId: string;
  lotId?: string;
  consolidationId?: string;
}
interface DispatchInput {
  receiverName: string;
  receiverOrganization: string;
  receiverDocsVerified: boolean;
  dispatchedKg: number;
  materialState: CleanlinessState;
  observations: string;
  evidence?: Omit<LotEvidence, 'id' | 'capturedAt'>;
}

export interface AtomicReservationResult {
  delivery?: DeliveryRecord;
  ok: boolean;
  reservation?: Reservation;
  error?: string;
}

export interface UtilizationConfirmResult {
  ok: boolean;
  error?: string;
}

interface DemoRepositoryContextValue extends DemoRepositoryState {
  isDemoMode: boolean;
  isFirebaseLive: boolean;
  authProfile: AuthUserProfile | null;
  authLoading: boolean;
  setRole: (role: UserRole) => void;
  // Reportes y Vision
  addReportPoint: (input: NewReportPointInput) => Promise<CitizenReport | null>;
  removeReportPoint: (reportId: string) => Promise<boolean>;
  saveVisionInspection: (inspection: VisionInspection) => void;
  reviewVisionInspection: (inspectionId: string, review: VisionHumanReview) => Promise<boolean>;
  createOperationFromReport: (
    reportId: string,
    estimatedKg?: number,
  ) => Promise<RecoveryOperation | null>;
  // Demanda industrial y Oportunidades
  addBuyerRequest: (input: NewBuyerRequestInput) => Promise<BuyerRequest | null>;
  updateBuyerRequestStatus: (requestId: string, status: BuyerRequest['status']) => Promise<boolean>;
  participateInBuyerRequest: (params: {
    buyerRequestId: string;
    estimatedKg: number;
    sectorId: string;
    zoneCategory: ZoneCategory;
    coords: Coordinates;
    observations?: string;
  }) => Promise<RecoveryOperation | null>;
  updateOperationStatus: (
    operationId: string,
    status: RecoveryOperation['status'],
    opts?: { beforePhotoUrl?: string; afterPhotoUrl?: string },
  ) => Promise<boolean>;
  simulateOpportunityRecovery: (opportunityId: string) => Promise<{
    createdLot: MaterialLot | null;
    grossCop: number;
  }>;
  // Costos del recuperador
  addRecovererCost: (input: {
    category: RecovererCostEntry['category'];
    amountCop: number;
    note: string;
    lotId?: string;
    operationId?: string;
  }) => Promise<RecovererCostEntry | null>;
  removeRecovererCost: (costId: string) => Promise<boolean>;
  // Lotes, evidencia, verificación y consolidación
  createLot: (input: NewLotInput) => Promise<MaterialLot | null>;
  addLotEvidence: (
    lotId: string,
    evidence: Omit<LotEvidence, 'id' | 'capturedAt'>,
  ) => Promise<boolean>;
  verifyLotByManager: (params: {
    lotId: string;
    verifiedMaterial: string;
    verifiedWeightKg: number;
    verifiedCleanliness: CleanlinessState;
    clearRiskFlag?: boolean;
    note?: string;
  }) => Promise<boolean>;
  createConsolidation: (params: {
    buyerRequestId: string;
    lotIds: string[];
  }) => Promise<LotConsolidation | null>;
  // Reservas atómicas
  reserveAtomic: (
    params: ReservationTarget,
    dispatch?: DispatchInput,
  ) => Promise<AtomicReservationResult>;
  scheduleDelivery: (params: ReservationTarget & DispatchInput) => Promise<DeliveryRecord | null>;
  confirmDeliveryReception: (params: {
    deliveryId: string;
    receivedKg: number;
    materialState: CleanlinessState;
    observations: string;
    evidenceFileName?: string;
    evidenceDataUrl?: string;
  }) => Promise<boolean>;
  requestDeliveryCorrection: (deliveryId: string, reason: string) => Promise<boolean>;
  rejectDelivery: (deliveryId: string, reason: string) => Promise<boolean>;
  confirmUtilization: (params: {
    deliveryId: string;
    evidenceFileName?: string;
    evidenceDataUrl?: string;
    observations?: string;
  }) => Promise<UtilizationConfirmResult>;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'trazaplastic_local_state_v4';

const INITIAL_DEMO_LOTS: MaterialLot[] = [
  {
    id: 'lot-demo-seed-1',
    code: 'TP-00021',
    publicToken: 'trzp-pub-21boca',
    sourceOperationIds: [],
    buyerRequestId: 'req-demo-pet-1',
    sectorId: 'bocagrande',
    zoneCategory: 'playa',
    coords: { lon: -75.553918, lat: 10.406583 },
    materialCatalogId: 'pet_clear_bottle',
    declaredMaterial: 'PET transparente',
    verifiedMaterial: 'PET transparente',
    color: 'Transparente',
    presentation: 'Compactado en sacos',
    cleanliness: 'limpio',
    verifiedCleanliness: 'limpio',
    hasRiskFlag: false,
    declaredWeightKg: 42,
    verifiedWeightKg: 41.2,
    pricePerKgCop: 1500,
    responsibleName: 'Mateo Herrera',
    organizationName: 'Asociación EcoCosta Cartagena',
    status: 'disponible',
    evidence: [
      {
        id: 'ev-seed-1',
        kind: 'lote',
        label: 'Acopio PET Bocagrande',
        fileName: 'lote-tp-00021.jpg',
        capturedAt: '2026-12-10T14:20:00.000Z',
        uploadedBy: 'Mateo Herrera',
      },
    ],
    events: [
      {
        id: 'evt-seed-1',
        type: 'creado',
        title: 'Lote registrado',
        detail: '42 kg declarados de PET transparente en Bocagrande.',
        actorRole: 'RECUPERADOR',
        actorLabel: 'Mateo Herrera',
        at: '2026-12-10T14:20:00.000Z',
      },
      {
        id: 'evt-seed-2',
        type: 'verificado_gestor',
        title: 'Verificado por gestor ambiental',
        detail: 'Pesaje en báscula calibrada: 41.2 kg · material limpio sin contaminantes.',
        actorRole: 'GESTOR',
        actorLabel: 'Carlos Mendoza · EcoGestor Cartagena',
        at: '2026-12-10T16:05:00.000Z',
      },
    ],
    isDemo: true,
    createdAt: '2026-12-10T14:20:00.000Z',
  },
];

function createFreshDemoState(role: UserRole = 'RECUPERADOR'): DemoRepositoryState {
  const safeRole = role in DEMO_USERS ? role : 'RECUPERADOR';
  return {
    currentRole: safeRole,
    currentUser: DEMO_USERS[safeRole],
    buyerRequests: RELOOP_DEMO_BUYER_REQUESTS.map((r) => ({
      ...r,
      color: 'Transparente',
      presentation: 'Compactado o en sacos',
      cleanlinessRequired: 'limpio',
    })),
    reports: isPresentation ? [{
      id: 'chambacu-pet', code: 'REP-101', title: 'Botellas PET en Chambacú',
      sectorId: 'chambacu', zoneCategory: 'zona_turistica', coords: { lat: 10.429, lon: -75.541 },
      declaredMaterial: 'Botellas PET', description: 'Botellas junto al sendero. Punto de demostración.',
      mapStatus: 'pendiente', reportStatus: 'pendiente_revision', reportedAt: new Date().toISOString(),
      isDemo: true,
    }] : INITIAL_REPORTS,
    opportunities: RELOOP_DEMO_OPPORTUNITIES,
    lots: [...INITIAL_DEMO_LOTS, ...INITIAL_LOTS],
    consolidations: [],
    reservations: [],
    deliveries: [],
    inspections: [],
    costs: [],
  };
}

function loadInitialState(): DemoRepositoryState {
  if (isPresentation) return createFreshDemoState('ADMINISTRADOR');
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoRepositoryState>;
      const role: UserRole =
        parsed.currentRole && parsed.currentRole in DEMO_USERS ? parsed.currentRole : 'RECUPERADOR';
      const fresh = createFreshDemoState(role);
      return {
        currentRole: role,
        currentUser: DEMO_USERS[role],
        buyerRequests: parsed.buyerRequests ?? fresh.buyerRequests,
        reports: parsed.reports ?? fresh.reports,
        opportunities: parsed.opportunities ?? fresh.opportunities,
        lots: parsed.lots ?? fresh.lots,
        consolidations: parsed.consolidations ?? [],
        reservations: parsed.reservations ?? [],
        deliveries: parsed.deliveries ?? [],
        inspections: parsed.inspections ?? [],
        costs: parsed.costs ?? [],
      };
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return createFreshDemoState('RECUPERADOR');
}

function persistState(state: DemoRepositoryState): void {
  if (isPresentation) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function makeEvent(params: Omit<LotEvent, 'id' | 'at'>): LotEvent {
  return {
    ...params,
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
  };
}

const DemoRepositoryContext = createContext<DemoRepositoryContextValue | null>(null);

function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

const roundKg = (kg: number) => Math.round(kg * 1000) / 1000;

function summarize(members: MaterialLot[]) {
  const kg = members.map((l) => l.verifiedWeightKg ?? l.declaredWeightKg);
  const total = kg.reduce((a, b) => a + b, 0);
  return {
    totalDeclaredKg: roundKg(members.reduce((sum, l) => sum + l.declaredWeightKg, 0)),
    totalVerifiedKg: roundKg(members.reduce((sum, l) => sum + (l.verifiedWeightKg ?? 0), 0)),
    shares: members.map((l, i) => ({
      lotId: l.id,
      lotCode: l.code,
      responsibleName: l.responsibleName,
      kg: kg[i]!,
      shareRatio: kg[i]! / total,
    })),
  };
}

function activeReservation(
  s: DemoRepositoryState,
  target: ReservationTarget & { reservationId?: string },
) {
  return s.reservations.find(
    (r) =>
      r.status === 'activa' &&
      r.buyerRequestId === target.buyerRequestId &&
      (!target.reservationId || target.reservationId === r.id) &&
      r.lotId === target.lotId &&
      r.consolidationId === target.consolidationId,
  );
}

function dispatchEvent(s: DemoRepositoryState, delivery: DeliveryRecord) {
  return makeEvent({
    type: 'entrega_programada',
    title: 'Entrega programada ' + delivery.code,
    detail: 'Despacho de ' + delivery.dispatchedKg + ' kg hacia ' + delivery.receiverOrganization,
    actorRole: s.currentRole,
    actorLabel: s.currentUser.displayName,
  });
}

function isPending(d: DeliveryRecord) {
  return d.status === 'programada' || d.status === 'correccion_solicitada';
}

function makeDelivery(
  snap: DemoRepositoryState,
  reservation: Reservation,
  params: ReservationTarget & DispatchInput,
) {
  const delivery: DeliveryRecord = {
    id: 'del-' + randomId(),
    reservationId: reservation.id,
    code: `ENT-${String(snap.deliveries.length + 1).padStart(4, '0')}`,
    buyerRequestId: params.buyerRequestId,
    lotId: params.lotId,
    consolidationId: params.consolidationId,
    deliveryResponsible: snap.currentUser.displayName,
    receiverName: params.receiverName,
    receiverOrganization: params.receiverOrganization,
    receiverDocsVerified: params.receiverDocsVerified,
    date: new Date().toISOString(),
    dispatchedKg: reservation.reservedKg,
    receivedKg: 0,
    materialState: params.materialState,
    evidence: params.evidence
      ? [
          {
            ...params.evidence,
            id: `ev-${Date.now()}`,
            capturedAt: new Date().toISOString(),
          },
        ]
      : [],
    observations: params.observations,
    status: 'programada',
    createdAt: new Date().toISOString(),
  };

  return delivery;
}

function nextLotCode(lots: MaterialLot[]): string {
  const maxNum = lots.reduce((max, l) => {
    const match = l.code.match(/TP-(\d+)/i);
    const n = match ? Number(match[1]) : 0;
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 21);
  return `TP-${String(maxNum + 1).padStart(5, '0')}`;
}

export function DemoRepositoryProvider({ children }: { children: ReactNode }) {
  const firebaseLive = !isPresentation && import.meta.env.MODE !== 'test';
  const [authProfile, setAuthProfile] = useState<AuthUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(firebaseLive);
  const [state, setState] = useState<DemoRepositoryState>(() =>
    firebaseLive
      ? {
          currentRole: 'CIUDADANO',
          currentUser: DEMO_USERS.CIUDADANO,
          buyerRequests: [],
          reports: [],
          opportunities: [],
          lots: [],
          consolidations: [],
          reservations: [],
          deliveries: [],
          inspections: [],
          costs: [],
        }
      : loadInitialState(),
  );
  const stateRef = useRef(state);

  const commit = useCallback(
    (updater: (prev: DemoRepositoryState) => DemoRepositoryState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      if (!firebaseLive) persistState(next);
      setState(next);
    },
    [firebaseLive],
  );

  useEffect(() => {
    if (!firebaseLive) return;
    if (!isFirebaseConfigured()) {setAuthLoading(false);return;}
    let stop: (() => void) | undefined;
    let generation = 0;
    let disposed = false;
    let unsubAuth: (() => void) | undefined;
    void Promise.all([import('@/services/firebase/authService'), firestore()])
      .then(([auth, db]) => {
        if (disposed) return;
        unsubAuth = auth.subscribeFirebaseAuth((profile) => {
          if (disposed) return;
          stop?.();
          const session = ++generation;
          setAuthProfile(profile);
          setAuthLoading(false);
          const role = profile?.role ?? 'CIUDADANO';
          commit(() => ({
            currentRole: role,
            currentUser: profile
              ? { ...profile, id: profile.uid, isDemo: false }
              : DEMO_USERS[role],
            buyerRequests: [],
            reports: [],
            opportunities: [],
            lots: [],
            consolidations: [],
            reservations: [],
            deliveries: [],
            inspections: [],
            costs: [],
          }));
          if (profile)
            stop = db.subscribeFirestoreCollections(
              profile,
              (patch) => {
                if (!disposed && session === generation) commit((prev) => ({ ...prev, ...patch }));
              },
              console.error,
            );
        });
      })
      .catch((error) => {
        console.error(error);
        if (!disposed) setAuthLoading(false);
      });
    return () => {
      disposed = true;
      unsubAuth?.();
      stop?.();
    };
  }, [commit, firebaseLive]);

  const workflow = useCallback(
    async (update: (prev: DemoRepositoryState) => DemoRepositoryState) => {
      const before = stateRef.current;
      const next = update(before);
      if (!firebaseLive) {
        commit(() => next);
        return true;
      }
      try {
        if (!authProfile || before.currentUser.id !== authProfile.uid) return false;
        await (await firestore()).persistWorkflow(before, next);
        // Las suscripciones publican el estado confirmado, sin sobrescribir cambios concurrentes.
        return true;
      } catch (error) {
        console.error('No se pudo completar la transacción', error);
        return false;
      }
    },
    [firebaseLive, authProfile, commit],
  );

  const setRole = useCallback(
    (role: UserRole) => {
      if (firebaseLive) return;
      commit((prev) => ({
        ...prev,
        currentRole: role,
        currentUser: DEMO_USERS[role],
      }));
    },
    [commit, firebaseLive],
  );

  const addReportPoint = useCallback(
    async (input: NewReportPointInput): Promise<CitizenReport | null> => {
      const created: CitizenReport = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: `REP-${String(Math.floor(100 + Math.random() * 900))}`,
        title: input.title.trim() || 'Punto de residuos marcado',
        sectorId: input.sectorId,
        zoneCategory: input.zoneCategory,
        coords: input.coords,
        declaredMaterial: input.declaredMaterial.trim() || 'Botellas PET',
        description:
          input.description.trim() ||
          'Ubicación exacta marcada directamente sobre la cartografía 3D de Cartagena.',
        photoDataUrl: input.photoDataUrl,
        photoConsent: input.photoConsent,
        mapStatus: input.mapStatus,
        reportStatus: input.aiInspectionId ? 'pendiente_revision' : 'reportado',
        aiInspectionId: input.aiInspectionId,
        aiSummary: input.aiSummary,
        aiMaterial: input.aiMaterial,
        aiRecommendation: input.aiRecommendation,
        aiSimulated: input.aiSimulated,
        reportedBy: stateRef.current.currentUser.displayName,
        reportedAt: new Date().toISOString(),
        isDemo: !firebaseLive || import.meta.env.MODE === 'demo',
      };

      if (firebaseLive && input.photoDataUrl) {
        try {
          created.photoDataUrl = await (
            await storage()
          ).uploadEvidenceDataUrl({
            folder: 'reports',
            entityId: created.id,
            fileName: created.code + '.jpg',
            dataUrl: input.photoDataUrl,
          });
        } catch {
          return null;
        }
      }
      created.reportedByUid = authProfile?.uid;
      const saved = await workflow((prev) => ({
        ...prev,
        reports: [created, ...prev.reports],
      }));
      return saved ? created : null;
    },
    [workflow, firebaseLive, authProfile],
  );

  const removeReportPoint = useCallback(
    async (reportId: string) => {
      if (firebaseLive) {
        try {
          await (await firestore()).removeDocument('reports', reportId);
          return true;
        } catch {
          return false;
        }
      }
      commit((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== reportId),
      }));
      return true;
    },
    [commit, firebaseLive],
  );

  const saveVisionInspection = useCallback(
    (inspection: VisionInspection) => {
      commit((prev) => ({
        ...prev,
        inspections: [inspection, ...prev.inspections.filter((i) => i.id !== inspection.id)],
        reports:
          !firebaseLive && inspection.reportId
            ? prev.reports.map((r) =>
                r.id === inspection.reportId
                  ? {
                      ...r,
                      aiInspectionId: inspection.id,
                      aiSummary: inspection.stage1SceneSummary,
                      aiRecommendation:
                        inspection.recommendedAction === 'revision_especializada_riesgo'
                          ? 'Revisión especializada por posible riesgo'
                          : inspection.recommendedAction === 'solicitar_nueva_foto'
                            ? 'Solicitar nueva fotografía con mejor iluminación'
                            : inspection.recommendedAction === 'requiere_limpieza_previa'
                              ? 'Acondicionamiento / limpieza previa recomendada'
                              : 'Disponible para recuperación asistida',
                      aiSimulated: inspection.isSimulated,
                      mapStatus: inspection.requiresSpecializedReview
                        ? 'urgente_riesgo'
                        : r.mapStatus,
                      reportStatus: inspection.requiresSpecializedReview
                        ? 'pendiente_revision'
                        : 'disponible_recuperacion',
                    }
                  : r,
              )
            : prev.reports,
      }));
      // El servidor conserva la salida original. El cliente solo mantiene la vista de la sesión.
    },
    [commit, firebaseLive],
  );

  const reviewVisionInspection = useCallback(
    async (inspectionId: string, review: VisionHumanReview) => {
      if (firebaseLive) {
        try {
          await (
            await firestore()
          ).patchDocument('inspections', inspectionId, { humanReview: review });
          return true;
        } catch {
          return false;
        }
      }
      commit((prev) => ({
        ...prev,
        inspections: prev.inspections.map((ins) =>
          ins.id === inspectionId ? { ...ins, humanReview: review } : ins,
        ),
      }));
      return true;
    },
    [commit, firebaseLive],
  );

  const createOperationFromReport = useCallback(
    async (reportId: string, estimatedKg = 25): Promise<RecoveryOperation | null> => {
      const rep = stateRef.current.reports.find((r) => r.id === reportId);
      if (!rep) return null;
      const defaultReq = stateRef.current.buyerRequests[0];
      const op: RecoveryOperation = {
        id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: `OP-${String(Math.floor(100 + Math.random() * 900))}`,
        title: rep.title,
        reportId: rep.id,
        buyerRequestId: defaultReq?.id,
        sectorId: rep.sectorId,
        zoneCategory: rep.zoneCategory,
        coords: rep.coords,
        priority: rep.mapStatus === 'urgente_riesgo' ? 'alta' : 'media',
        expectedMaterial: rep.declaredMaterial,
        estimatedKg,
        pricePerKgCop: defaultReq?.pricePerKgCop ?? 1500,
        status: 'disponible',
        observations: rep.description,
        isDemo: rep.isDemo,
        createdAt: new Date().toISOString(),
      };

      if (
        stateRef.current.opportunities.some(
          (o) => o.reportId === reportId && o.status !== 'cancelada',
        )
      )
        return null;
      const saved = await workflow((prev) => ({
        ...prev,
        opportunities: [op, ...prev.opportunities],
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? { ...r, reportStatus: 'disponible_recuperacion', mapStatus: 'pendiente' }
            : r,
        ),
      }));
      return saved ? op : null;
    },
    [workflow],
  );

  const addBuyerRequest = useCallback(
    async (input: NewBuyerRequestInput): Promise<BuyerRequest | null> => {
      const created: BuyerRequest = {
        id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: `DEM-${String(Math.floor(100 + Math.random() * 900))}`,
        buyerOrganizationId:stateRef.current.currentUser.id,
        buyerName: input.buyerName.trim() || stateRef.current.currentUser.organizationName,
        materialCatalogId: input.materialCatalogId,
        materialLabel: input.materialLabel,
        color: input.color,
        presentation: input.presentation,
        cleanlinessRequired: input.cleanlinessRequired,
        requirements: input.requirements,
        targetQuantityKg: Math.max(10, input.targetQuantityKg),
        minBatchKg: Math.max(5, input.minBatchKg),
        frequency: input.frequency,
        pricePerKgCop: Math.max(100, input.pricePerKgCop),
        isPriceDemoReference: input.isPriceDemoReference,
        deliveryPoint: {
          name: input.deliveryPointName.trim() || 'Punto industrial Cartagena',
          sectorId: input.sectorId,
          zoneCategory: input.zoneCategory,
          coords: input.coords,
          schedule: input.schedule.trim() || 'Lun–Sáb 07:30–17:00',
          conditions: input.conditions.trim() || 'Material seco y libre de orgánicos.',
        },
        committedKg: 0,
        fulfilledKg: 0,
        status: 'abierta',
        isDemo: input.isPriceDemoReference,
        createdAt: new Date().toISOString(),
      };
      const saved = await workflow((prev) => ({
        ...prev,
        buyerRequests: [created, ...prev.buyerRequests],
      }));
      return saved ? created : null;
    },
    [workflow],
  );

  const updateBuyerRequestStatus = useCallback(
    async (requestId: string, status: BuyerRequest['status']) => {
      return workflow((prev) => ({
        ...prev,
        buyerRequests: prev.buyerRequests.map((r) => (r.id === requestId ? { ...r, status } : r)),
      }));
    },
    [workflow],
  );

  const participateInBuyerRequest = useCallback(
    async (params: {
      buyerRequestId: string;
      estimatedKg: number;
      sectorId: string;
      zoneCategory: ZoneCategory;
      coords: Coordinates;
      observations?: string;
    }): Promise<RecoveryOperation | null> => {
      const req = stateRef.current.buyerRequests.find((r) => r.id === params.buyerRequestId);
      if (
        !req ||
        req.status === 'pausada' ||
        req.status === 'completada' ||
        !Number.isFinite(params.estimatedKg) ||
        params.estimatedKg < 0.001
      )
        return null;

      const op: RecoveryOperation = {
        id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: `OP-${String(Math.floor(100 + Math.random() * 900))}`,
        title: `Recuperación ${req.materialLabel} (${req.code})`,
        buyerRequestId: req.id,
        sectorId: params.sectorId,
        zoneCategory: params.zoneCategory,
        coords: params.coords,
        priority: 'media',
        expectedMaterial: req.materialLabel,
        estimatedKg: roundKg(params.estimatedKg),
        committedKg: roundKg(params.estimatedKg),
        pricePerKgCop: req.pricePerKgCop,
        status: 'asignada',
        assignedRecovererName: stateRef.current.currentUser.displayName,
        observations:
          params.observations?.trim() ||
          `Participación comprometida para ${req.buyerName} (${req.deliveryPoint.name}).`,
        isDemo: req.isDemo,
        createdAt: new Date().toISOString(),
      };

      const saved = await workflow((prev) => ({
        ...prev,
        opportunities: [op, ...prev.opportunities],
        buyerRequests: prev.buyerRequests.map((r) =>
          r.id === req.id
            ? {
                ...r,
                committedKg: roundKg(r.committedKg + op.estimatedKg),
                status: r.status === 'abierta' ? 'en_cumplimiento' : r.status,
              }
            : r,
        ),
      }));
      return saved ? op : null;
    },
    [workflow],
  );

  const updateOperationStatus = useCallback(
    async (
      operationId: string,
      status: RecoveryOperation['status'],
      opts?: { beforePhotoUrl?: string; afterPhotoUrl?: string },
    ) => {
      return workflow((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((op) =>
          op.id === operationId
            ? {
                ...op,
                status,
                assignedRecovererName: op.assignedRecovererName ?? prev.currentUser.displayName,
                beforePhotoUrl: opts?.beforePhotoUrl ?? op.beforePhotoUrl,
                afterPhotoUrl: opts?.afterPhotoUrl ?? op.afterPhotoUrl,
              }
            : op,
        ),
      }));
    },
    [workflow],
  );

  const simulateOpportunityRecovery = useCallback(
    async (opportunityId: string) => {
      const target = stateRef.current.opportunities.find((op) => op.id === opportunityId);
      if (
        !target ||
        !Number.isFinite(target.estimatedKg) ||
        target.estimatedKg <= 0 ||
        !['disponible', 'asignada', 'en_proceso'].includes(target.status)
      ) {
        return { createdLot: null, grossCop: 0 };
      }

      if (
        target.buyerRequestId &&
        !stateRef.current.buyerRequests.some(
          (r) =>
            r.id === target.buyerRequestId && ['abierta', 'en_cumplimiento'].includes(r.status),
        )
      )
        return { createdLot: null, grossCop: 0 };
      const lotCode = nextLotCode(stateRef.current.lots);
      const lotNum = lotCode.replace(/^TP-/i, '');
      const alreadyCommittedByParticipation = (target.committedKg ?? 0) > 0;
      const newLot: MaterialLot = {
        id: 'lot-' + randomId(),
        ownerUid: authProfile?.uid,
        committedKg: target.buyerRequestId ? target.estimatedKg : 0,
        code: lotCode,
        publicToken: `trzp-pub-${randomId()}`,
        sourceOperationIds: [target.id],
        buyerRequestId: target.buyerRequestId,
        sectorId: target.sectorId,
        zoneCategory: target.zoneCategory,
        coords: target.coords,
        materialCatalogId: stateRef.current.buyerRequests.find(
          (r) => r.id === target.buyerRequestId,
        )?.materialCatalogId,
        declaredMaterial: target.expectedMaterial,
        color: 'Transparente',
        presentation: 'En sacos compactados',
        cleanliness: 'limpio',
        hasRiskFlag: false,
        declaredWeightKg: target.estimatedKg,
        pricePerKgCop: target.pricePerKgCop,
        responsibleName: stateRef.current.currentUser.displayName,
        organizationName: stateRef.current.currentUser.organizationName,
        status: 'disponible',
        evidence: firebaseLive
          ? []
          : [
              {
                id: `ev-${Date.now()}`,
                kind: 'lote',
                label: `Recuperación ${target.title}`,
                fileName: `evidencia-${lotNum}.jpg`,
                capturedAt: new Date().toISOString(),
                uploadedBy: stateRef.current.currentUser.displayName,
              },
            ],
        events: [
          makeEvent({
            type: 'creado',
            title: 'Lote registrado desde oportunidad',
            detail: `${target.estimatedKg} kg declarados de ${target.expectedMaterial} en ${target.title}.`,
            actorRole: stateRef.current.currentRole,
            actorLabel: stateRef.current.currentUser.displayName,
          }),
        ],
        isDemo: !firebaseLive,
        createdAt: new Date().toISOString(),
      };

      const grossCop = Math.round(target.estimatedKg * target.pricePerKgCop);

      const saved = await workflow((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((op) =>
          op.id === opportunityId
            ? {
                ...op,
                status: 'completada' as const,
                assignedRecovererName: prev.currentUser.displayName,
              }
            : op,
        ),
        reports: target.reportId
          ? prev.reports.map((rep) =>
              rep.id === target.reportId
                ? {
                    ...rep,
                    mapStatus: 'entregado' as const,
                    recoveryOperationId: target.id,
                    reportStatus: 'recuperacion_registrada' as const,
                  }
                : rep,
            )
          : prev.reports,
        buyerRequests:
          target.buyerRequestId && !alreadyCommittedByParticipation
            ? prev.buyerRequests.map((req) =>
                req.id === target.buyerRequestId
                  ? {
                      ...req,
                      committedKg: roundKg(req.committedKg + target.estimatedKg),
                      status: 'en_cumplimiento',
                    }
                  : req,
              )
            : prev.buyerRequests,
        lots: [newLot, ...prev.lots],
      }));

      if (!saved) return { createdLot: null, grossCop: 0 };
      return { createdLot: newLot, grossCop };
    },
    [workflow, firebaseLive, authProfile],
  );

  const addRecovererCost = useCallback(
    async (input: {
      category: RecovererCostEntry['category'];
      amountCop: number;
      note: string;
      lotId?: string;
      operationId?: string;
    }): Promise<RecovererCostEntry | null> => {
      const entry: RecovererCostEntry = {
        id: `cost-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ownerUid: authProfile?.uid,
        category: input.category,
        amountCop: Math.max(0, Math.round(input.amountCop)),
        note: input.note.trim() || 'Costo operativo registrado',
        lotId: input.lotId,
        operationId: input.operationId,
        createdAt: new Date().toISOString(),
      };
      if (firebaseLive) {
        try {
          await (await firestore()).saveDocument('recovererCosts', entry.id, entry);
          return entry;
        } catch {
          return null;
        }
      }
      commit((prev) => ({ ...prev, costs: [entry, ...prev.costs] }));
      return entry;
    },
    [commit, firebaseLive, authProfile],
  );

  const removeRecovererCost = useCallback(
    async (costId: string) => {
      if (firebaseLive) {
        try {
          await (await firestore()).removeDocument('recovererCosts', costId);
          return true;
        } catch {
          return false;
        }
      }
      commit((prev) => ({ ...prev, costs: prev.costs.filter((c) => c.id !== costId) }));
      return true;
    },
    [commit, firebaseLive],
  );

  const createLot = useCallback(
    async (input: NewLotInput): Promise<MaterialLot | null> => {
      if (!Number.isFinite(input.declaredWeightKg) || input.declaredWeightKg <= 0) return null;
      const sources = new Set(input.sourceOperationIds);
      const ops = stateRef.current.opportunities.filter((op) => sources.has(op.id));
      if (
        ops.length !== sources.size ||
        ops.some(
          (op) =>
            op.status === 'completada' ||
            op.status === 'cancelada' ||
            (op.committedKg && op.buyerRequestId !== input.buyerRequestId),
        )
      )
        return null;
      const lotCode = nextLotCode(stateRef.current.lots);
      const evidence: LotEvidence[] = input.evidenceFileName
        ? [
            {
              id: `ev-${Date.now()}`,
              kind: 'lote',
              label: 'Fotografía inicial del lote',
              fileName: input.evidenceFileName,
              dataUrl: input.evidencePhotoUrl,
              capturedAt: new Date().toISOString(),
              uploadedBy: stateRef.current.currentUser.displayName,
            },
          ]
        : [];

      const created: MaterialLot = {
        id: `lot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: lotCode,
        ownerUid: authProfile?.uid,
        committedKg: roundKg(ops.reduce((sum, op) => sum + (op.committedKg ?? 0), 0)),
        publicToken: `trzp-pub-${randomId()}`,
        sourceOperationIds: input.sourceOperationIds ?? [],
        buyerRequestId: input.buyerRequestId,
        sectorId: input.sectorId,
        zoneCategory: input.zoneCategory,
        coords: input.coords,
        materialCatalogId: input.materialCatalogId ?? 'pet_clear_bottle',
        declaredMaterial: input.declaredMaterial,
        color: input.color || 'Transparente',
        presentation: input.presentation || 'En sacos',
        cleanliness: input.cleanliness,
        hasRiskFlag: Boolean(input.hasRiskFlag),
        declaredWeightKg: Math.max(0.5, input.declaredWeightKg),
        pricePerKgCop:
          input.pricePerKgCop ??
          stateRef.current.buyerRequests.find((r) => r.id === input.buyerRequestId)
            ?.pricePerKgCop ??
          1500,
        responsibleName: stateRef.current.currentUser.displayName,
        organizationName: stateRef.current.currentUser.organizationName,
        status: 'disponible',
        evidence,
        events: [
          makeEvent({
            type: 'creado',
            title: 'Lote registrado',
            detail: `${input.declaredWeightKg} kg declarados de ${input.declaredMaterial} (${input.cleanliness}).`,
            actorRole: stateRef.current.currentRole,
            actorLabel: stateRef.current.currentUser.displayName,
          }),
        ],
        isDemo: !firebaseLive,
        createdAt: new Date().toISOString(),
      };

      if (firebaseLive && input.evidencePhotoUrl && evidence[0]) {
        try {
          evidence[0].dataUrl = await (
            await storage()
          ).uploadEvidenceDataUrl({
            folder: 'lots',
            entityId: created.id,
            fileName: evidence[0].fileName,
            dataUrl: input.evidencePhotoUrl,
          });
        } catch {
          return null;
        }
      }
      if (
        stateRef.current.lots.some((l) => l.code === created.code) ||
        ops.some((op) => !stateRef.current.opportunities.includes(op))
      )
        return null;
      const saved = await workflow((prev) => ({
        ...prev,
        lots: [created, ...prev.lots],
        reports: prev.reports.map((rep) => {
          const source = ops.find((op) => op.reportId === rep.id);
          return source
            ? {
                ...rep,
                reportStatus: 'recuperacion_registrada',
                mapStatus: 'entregado',
                recoveryOperationId: source.id,
              }
            : rep;
        }),
        opportunities:
          input.sourceOperationIds && input.sourceOperationIds.length > 0
            ? prev.opportunities.map((op) =>
                input.sourceOperationIds?.includes(op.id)
                  ? { ...op, status: 'completada' as const }
                  : op,
              )
            : prev.opportunities,
      }));
      return saved ? created : null;
    },
    [workflow, firebaseLive, authProfile],
  );

  const addLotEvidence = useCallback(
    async (lotId: string, evidence: Omit<LotEvidence, 'id' | 'capturedAt'>) => {
      const ev: LotEvidence = {
        ...evidence,
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        capturedAt: new Date().toISOString(),
      };
      if (firebaseLive && ev.dataUrl) {
        try {
          ev.dataUrl = await (
            await storage()
          ).uploadEvidenceDataUrl({
            folder: 'lots',
            entityId: lotId,
            fileName: ev.fileName,
            dataUrl: ev.dataUrl,
          });
        } catch {
          return false;
        }
      }
      if (!stateRef.current.lots.some((l) => l.id === lotId)) return false;
      return workflow((prev) => ({
        ...prev,
        lots: prev.lots.map((l) =>
          l.id === lotId
            ? {
                ...l,
                evidence: [...(l.evidence ?? []), ev],
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'evidencia_adjunta',
                    title: 'Evidencia fotográfica adjunta',
                    detail: `${ev.label} (${ev.fileName}).`,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));
    },
    [workflow, firebaseLive],
  );

  const verifyLotByManager = useCallback(
    async (params: {
      lotId: string;
      verifiedMaterial: string;
      verifiedWeightKg: number;
      verifiedCleanliness: CleanlinessState;
      clearRiskFlag?: boolean;
      note?: string;
    }) => {
      const lot = stateRef.current.lots.find((l) => l.id === params.lotId);
      if (
        !lot ||
        !['disponible', 'consolidado'].includes(lot.status) ||
        !Number.isFinite(params.verifiedWeightKg) ||
        params.verifiedWeightKg <= 0
      )
        return false;
      return workflow((prev) => {
        const lots = prev.lots.map((l) =>
          l.id === params.lotId
            ? {
                ...l,
                verifiedMaterial: params.verifiedMaterial,
                verifiedWeightKg: Math.max(0.1, params.verifiedWeightKg),
                verifiedCleanliness: params.verifiedCleanliness,
                hasRiskFlag: params.clearRiskFlag ? false : l.hasRiskFlag,
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'verificado_gestor',
                    title: 'Lote verificado por gestor',
                    detail: `Báscula: ${params.verifiedWeightKg} kg · ${params.verifiedMaterial} · ${params.verifiedCleanliness}.${params.note ? ` ${params.note}` : ''}`,
                    actorRole: prev.currentRole,
                    actorLabel: `${prev.currentUser.displayName} · ${prev.currentUser.organizationName}`,
                  }),
                ],
              }
            : l,
        );
        return {
          ...prev,
          lots,
          consolidations: prev.consolidations.map((c) =>
            c.id === lot.consolidationId
              ? { ...c, ...summarize(lots.filter((l) => c.lotIds.includes(l.id))) }
              : c,
          ),
        };
      });
    },
    [workflow],
  );

  const createConsolidation = useCallback(
    async (params: {
      buyerRequestId: string;
      lotIds: string[];
    }): Promise<LotConsolidation | null> => {
      const uniqueIds = Array.from(new Set(params.lotIds));
      const members = uniqueIds
        .map((id) => stateRef.current.lots.find((l) => l.id === id))
        .filter((l): l is MaterialLot => Boolean(l) && l?.status === 'disponible');
      if (
        members.length < 2 ||
        members.length !== uniqueIds.length ||
        members.some(
          (l) =>
            l.consolidationId ||
            l.reservationId ||
            (l.committedKg && l.buyerRequestId !== params.buyerRequestId),
        ) ||
        !stateRef.current.buyerRequests.some(
          (r) =>
            r.id === params.buyerRequestId && ['abierta', 'en_cumplimiento'].includes(r.status),
        )
      )
        return null;
      const summary = summarize(members);

      const cons: LotConsolidation = {
        id: 'cons-' + randomId(),
        code: `CONS-${String(stateRef.current.consolidations.length + 1).padStart(3, '0')}`,
        buyerRequestId: params.buyerRequestId,
        lotIds: members.map((m) => m.id),
        ...summary,
        status: 'abierta',
        createdAt: new Date().toISOString(),
      };

      const saved = await workflow((prev) => ({
        ...prev,
        consolidations: [cons, ...prev.consolidations],
        lots: prev.lots.map((l) =>
          cons.lotIds.includes(l.id)
            ? {
                ...l,
                status: 'consolidado' as const,
                consolidationId: cons.id,
                buyerRequestId: params.buyerRequestId,
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'consolidado',
                    title: `Integrado en consolidado ${cons.code}`,
                    detail: `Participación proporcional: ${Math.round((summary.shares.find((s) => s.lotId === l.id)?.shareRatio ?? 0) * 100)} %.`,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));

      return saved ? cons : null;
    },
    [workflow],
  );

  const reserveAtomic = useCallback(
    async (
      params: ReservationTarget,
      dispatch?: DispatchInput,
    ): Promise<AtomicReservationResult> => {
      const snap = stateRef.current;
      const req = snap.buyerRequests.find((r) => r.id === params.buyerRequestId);
      if (
        !req ||
        !['abierta', 'en_cumplimiento'].includes(req.status) ||
        Boolean(params.lotId) === Boolean(params.consolidationId)
      )
        return { ok: false, error: 'Selecciona un lote o consolidado y una solicitud abierta.' };
      const cons = snap.consolidations.find((c) => c.id === params.consolidationId);
      const ids = cons?.lotIds ?? (params.lotId ? [params.lotId] : []);
      const members = snap.lots.filter((l) => ids.includes(l.id));
      if (
        !ids.length ||
        members.length !== ids.length ||
        (cons && (cons.buyerRequestId !== req.id || !['abierta', 'lista'].includes(cons.status))) ||
        members.some(
          (l) =>
            l.status !== (cons ? 'consolidado' : 'disponible') ||
            l.consolidationId !== cons?.id ||
            l.reservationId ||
            (l.committedKg && l.buyerRequestId !== req.id),
        ) ||
        snap.reservations.some(
          (r) =>
            r.status === 'activa' &&
            ((r.lotId && ids.includes(r.lotId)) || (cons && r.consolidationId === cons.id)),
        )
      ) {
        return {
          ok: false,
          error: 'Doble reserva bloqueada. Revisa el estado y la solicitud de los lotes.',
        };
      }
      const summary = summarize(members);
      const reservedKg = roundKg(summary.shares.reduce((sum, share) => sum + share.kg, 0));
      const previousCommitmentKg = roundKg(
        members.reduce((sum, l) => sum + (l.committedKg ?? 0), 0),
      );
      if (
        !Number.isFinite(reservedKg) ||
        reservedKg <= 0 ||
        previousCommitmentKg > req.committedKg + 0.0001
      )
        return { ok: false, error: 'Revisa el peso y los compromisos previos.' };
      const reservation: Reservation = {
        id: 'res-' + randomId(),
        code: 'RES-' + String(snap.reservations.length + 1).padStart(4, '0'),
        ...params,
        reservedKg,
        previousCommitmentKg,
        pricePerKgCop: req.pricePerKgCop,
        status: 'activa',
        createdBy: snap.currentUser.displayName,
        createdAt: new Date().toISOString(),
      };
      const delivery = dispatch && makeDelivery(snap, reservation, { ...dispatch, ...params });
      const saved = await workflow((prev) => ({
        ...prev,
        reservations: [reservation, ...prev.reservations],
        deliveries: delivery ? [delivery, ...prev.deliveries] : prev.deliveries,
        consolidations: prev.consolidations.map((c) =>
          c.id === cons?.id
            ? { ...c, ...summary, status: 'reservada', reservationId: reservation.id }
            : c,
        ),
        lots: prev.lots.map((l) =>
          ids.includes(l.id)
            ? {
                ...l,
                status: 'reservado',
                buyerRequestId: req.id,
                reservationId: reservation.id,
                committedKg: undefined,
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'reservado',
                    title: 'Reserva ' + reservation.code,
                    detail: req.buyerName,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                  ...(delivery ? [dispatchEvent(prev, delivery)] : []),
                ],
              }
            : l,
        ),
        buyerRequests: prev.buyerRequests.map((r) =>
          r.id === req.id
            ? {
                ...r,
                lastReservationId: reservation.id,
                status: 'en_cumplimiento',
                committedKg: roundKg(r.committedKg - previousCommitmentKg + reservedKg),
              }
            : r,
        ),
      }));
      return saved
        ? { ok: true, reservation, delivery }
        : {
            ok: false,
            error: 'No se pudo guardar la reserva. Actualiza los datos e inténtalo nuevamente.',
          };
    },
    [workflow],
  );

  const scheduleDelivery = useCallback(
    async (params: ReservationTarget & DispatchInput) => {
      const snap = stateRef.current;
      const reservation = activeReservation(snap, params);
      if (
        !reservation ||
        snap.deliveries.some(
          (d) =>
            d.reservationId === reservation.id ||
            (isPending(d) && activeReservation(snap, d)?.id === reservation.id),
        )
      )
        return null;
      const delivery = makeDelivery(snap, reservation, params);
      const saved = await workflow((prev) => ({
        ...prev,
        deliveries: [delivery, ...prev.deliveries],
        lots: prev.lots.map((l) =>
          l.reservationId === reservation.id
            ? { ...l, events: [...(l.events ?? []), dispatchEvent(prev, delivery)] }
            : l,
        ),
      }));
      return saved ? delivery : null;
    },
    [workflow],
  );

  const confirmDeliveryReception = useCallback(
    async (params: {
      deliveryId: string;
      receivedKg: number;
      materialState: CleanlinessState;
      observations: string;
      evidenceFileName?: string;
      evidenceDataUrl?: string;
    }) => {
      const target = stateRef.current.deliveries.find((d) => d.id === params.deliveryId);
      if (!target || !isPending(target)) return false;
      const activeRes = activeReservation(stateRef.current, target);
      if (!activeRes || !stateRef.current.buyerRequests.some((r) => r.id === target.buyerRequestId))
        return false;
      if (!Number.isFinite(params.receivedKg) || params.receivedKg < 0.001) return false;

      const newEv: LotEvidence[] = params.evidenceFileName
        ? [
            {
              id: `ev-rec-${Date.now()}`,
              kind: 'entrega',
              label: 'Evidencia de recepción en báscula',
              fileName: params.evidenceFileName,
              dataUrl: params.evidenceDataUrl,
              capturedAt: new Date().toISOString(),
              uploadedBy: stateRef.current.currentUser.displayName,
            },
          ]
        : [];

      const cons = target.consolidationId
        ? stateRef.current.consolidations.find((c) => c.id === target.consolidationId)
        : undefined;
      const affectedLotIds = cons ? cons.lotIds : target.lotId ? [target.lotId] : [];

      if (
        !affectedLotIds.length ||
        affectedLotIds.some(
          (id) =>
            !stateRef.current.lots.some(
              (l) => l.id === id && l.reservationId === activeRes.id && l.status === 'reservado',
            ),
        )
      )
        return false;
      const weights = new Map(
        allocateShares(cons?.shares ?? [], params.receivedKg, 0).map((s) => [s.lotId, s.kg]),
      );
      if (cons && affectedLotIds.some((id) => !weights.has(id))) return false;
      return workflow((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === params.deliveryId
            ? {
                ...d,
                reservationId: activeRes.id,
                receivedKg: roundKg(params.receivedKg),
                materialState: params.materialState,
                observations: params.observations || d.observations,
                evidence: [...d.evidence, ...newEv],
                status: 'recibida' as const,
                date: new Date().toISOString(),
              }
            : d,
        ),
        consolidations: cons
          ? prev.consolidations.map((c) =>
              c.id === cons.id ? { ...c, status: 'entregada' as const } : c,
            )
          : prev.consolidations,
        reservations: prev.reservations.map((r) =>
          r.id === activeRes.id ? { ...r, status: 'entregada' as const } : r,
        ),
        buyerRequests: prev.buyerRequests.map((r) => {
          if (r.id !== target.buyerRequestId) return r;
          const nextFulfilled = roundKg(r.fulfilledKg + params.receivedKg);
          return {
            ...r,
            lastDeliveryId: target.id,
            fulfilledKg: nextFulfilled,
            status:
              nextFulfilled >= r.targetQuantityKg || r.status === 'completada'
                ? 'completada'
                : r.status === 'pausada'
                  ? 'pausada'
                  : 'en_cumplimiento',
          };
        }),
        lots: prev.lots.map((l) => {
          if (!affectedLotIds.includes(l.id)) return l;
          const receivedForLot = weights.get(l.id) ?? roundKg(params.receivedKg);
          return {
            ...l,
            status: 'entregado' as const,
            verifiedWeightKg: receivedForLot,
            verifiedCleanliness: params.materialState,
            events: [
              ...(l.events ?? []),
              makeEvent({
                type: 'recepcion_confirmada',
                title: `Recepción confirmada (${target.code})`,
                detail: `Peso recibido en báscula: ${receivedForLot} kg · ${target.receiverOrganization}.`,
                actorRole: prev.currentRole,
                actorLabel: prev.currentUser.displayName,
              }),
            ],
          };
        }),
      }));
    },
    [workflow],
  );

  const requestDeliveryCorrection = useCallback(
    async (deliveryId: string, reason: string) => {
      const target = stateRef.current.deliveries.find((d) => d.id === deliveryId);
      if (!target || !isPending(target)) return false;
      const activeRes = activeReservation(stateRef.current, target);
      if (!activeRes || !stateRef.current.buyerRequests.some((r) => r.id === target.buyerRequestId))
        return false;
      if (!reason.trim()) return false;
      const cons = target.consolidationId
        ? stateRef.current.consolidations.find((c) => c.id === target.consolidationId)
        : undefined;
      const affectedLotIds = cons ? cons.lotIds : target.lotId ? [target.lotId] : [];
      if (
        !affectedLotIds.length ||
        affectedLotIds.some(
          (id) =>
            !stateRef.current.lots.some(
              (l) => l.id === id && l.reservationId === activeRes.id && l.status === 'reservado',
            ),
        )
      )
        return false;
      return workflow((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId
            ? {
                ...d,
                reservationId: activeRes.id,
                status: 'correccion_solicitada' as const,
                rejectionReason: reason,
              }
            : d,
        ),
        lots: prev.lots.map((l) =>
          affectedLotIds.includes(l.id)
            ? {
                ...l,
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'correccion_solicitada',
                    title: 'Corrección solicitada por gestor',
                    detail: reason,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));
    },
    [workflow],
  );

  const rejectDelivery = useCallback(
    async (deliveryId: string, reason: string) => {
      const target = stateRef.current.deliveries.find((d) => d.id === deliveryId);
      if (!target || !isPending(target)) return false;
      const activeRes = activeReservation(stateRef.current, target);
      if (!activeRes || !stateRef.current.buyerRequests.some((r) => r.id === target.buyerRequestId))
        return false;
      if (!reason.trim()) return false;
      const cons = target.consolidationId
        ? stateRef.current.consolidations.find((c) => c.id === target.consolidationId)
        : undefined;
      const affectedLotIds = cons ? cons.lotIds : target.lotId ? [target.lotId] : [];
      const releaseKg = activeRes.reservedKg;
      if (
        !affectedLotIds.length ||
        affectedLotIds.some(
          (id) =>
            !stateRef.current.lots.some(
              (l) => l.id === id && l.reservationId === activeRes.id && l.status === 'reservado',
            ),
        )
      )
        return false;
      return workflow((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId
            ? {
                ...d,
                reservationId: activeRes.id,
                status: 'rechazada' as const,
                rejectionReason: reason,
              }
            : d,
        ),
        reservations: prev.reservations.map((r) =>
          activeRes && r.id === activeRes.id ? { ...r, status: 'cancelada' as const } : r,
        ),
        consolidations: cons
          ? prev.consolidations.map((c) =>
              c.id === cons.id ? { ...c, status: 'abierta' as const, reservationId: undefined } : c,
            )
          : prev.consolidations,
        buyerRequests: prev.buyerRequests.map((req) =>
          req.id === target.buyerRequestId
            ? {
                ...req,
                lastDeliveryId: target.id,
                committedKg: Math.max(0, roundKg(req.committedKg - releaseKg)),
                status:
                  req.status === 'en_cumplimiento' &&
                  req.fulfilledKg === 0 &&
                  roundKg(req.committedKg - releaseKg) <= 0
                    ? 'abierta'
                    : req.status,
              }
            : req,
        ),
        lots: prev.lots.map((l) =>
          affectedLotIds.includes(l.id)
            ? {
                ...l,
                status: cons ? ('consolidado' as const) : ('disponible' as const),
                reservationId: undefined,
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'rechazado',
                    title: 'Entrega rechazada con justificación',
                    detail: reason,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));
    },
    [workflow],
  );

  const confirmUtilization = useCallback(
    async (params: {
      deliveryId: string;
      evidenceFileName?: string;
      evidenceDataUrl?: string;
      observations?: string;
    }): Promise<UtilizationConfirmResult> => {
      if (!params.evidenceFileName?.trim()) {
        return {
          ok: false,
          error:
            'Bloqueado por trazabilidad: no se puede confirmar el aprovechamiento sin adjuntar evidencia documental o fotográfica.',
        };
      }

      const target = stateRef.current.deliveries.find((d) => d.id === params.deliveryId);
      if (!target) {
        return { ok: false, error: 'Entrega no encontrada.' };
      }
      if (target.status !== 'recibida') {
        return {
          ok: false,
          error: 'Primero debe confirmarse la recepción física del material.',
        };
      }

      const ev: LotEvidence = {
        id: `ev-aprov-${Date.now()}`,
        kind: 'aprovechamiento',
        label: 'Soporte de aprovechamiento',
        fileName: params.evidenceFileName.trim(),
        dataUrl: params.evidenceDataUrl,
        capturedAt: new Date().toISOString(),
        uploadedBy: stateRef.current.currentUser.displayName,
      };

      const cons = target.consolidationId
        ? stateRef.current.consolidations.find((c) => c.id === target.consolidationId)
        : undefined;
      const affectedLotIds = cons ? cons.lotIds : target.lotId ? [target.lotId] : [];
      const nowIso = new Date().toISOString();

      if (firebaseLive) {
        if (!params.evidenceDataUrl) return { ok: false, error: 'Adjunta un archivo de soporte.' };
        try {
          ev.dataUrl = await (
            await storage()
          ).uploadEvidenceDataUrl({
            folder: 'deliveries',
            entityId: target.id,
            fileName: ev.fileName,
            dataUrl: params.evidenceDataUrl,
          });
        } catch {
          return { ok: false, error: 'No se pudo subir el soporte.' };
        }
        if (!stateRef.current.deliveries.some((d) => d.id === target.id && d.status === 'recibida'))
          return { ok: false, error: 'La entrega cambió.' };
      }
      const saved = await workflow((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === params.deliveryId
            ? {
                ...d,
                status: 'aprovechamiento_confirmado' as const,
                utilizationEvidence: [...(d.utilizationEvidence ?? []), ev],
                utilizationConfirmedAt: nowIso,
                observations: params.observations
                  ? `${d.observations} · ${params.observations}`
                  : d.observations,
              }
            : d,
        ),
        consolidations: cons
          ? prev.consolidations.map((c) =>
              c.id === cons.id ? { ...c, status: 'aprovechamiento_confirmado' as const } : c,
            )
          : prev.consolidations,
        lots: prev.lots.map((l) =>
          affectedLotIds.includes(l.id)
            ? {
                ...l,
                status: 'aprovechamiento_confirmado' as const,
                evidence: [...(l.evidence ?? []), ev],
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'aprovechamiento_confirmado',
                    title: 'Aprovechamiento confirmado con evidencia',
                    detail: `Soporte adjunto: ${ev.fileName}.`,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));
      return saved ? { ok: true } : { ok: false, error: 'No se pudo guardar la confirmación.' };
    },
    [workflow, firebaseLive],
  );

  const resetDemoData = useCallback(() => {
    if (firebaseLive) return;
    if (isPresentation) {
      window.location.reload();
      return;
    }
    const fresh = createFreshDemoState(stateRef.current.currentRole);
    stateRef.current = fresh;
    persistState(fresh);
    setState(fresh);
  }, [firebaseLive]);

  const value = useMemo<DemoRepositoryContextValue>(
    () => ({
      ...state,
      isDemoMode: !firebaseLive,
      isFirebaseLive: firebaseLive,
      authProfile,
      authLoading,
      setRole,
      addReportPoint,
      removeReportPoint,
      saveVisionInspection,
      reviewVisionInspection,
      createOperationFromReport,
      addBuyerRequest,
      updateBuyerRequestStatus,
      participateInBuyerRequest,
      updateOperationStatus,
      simulateOpportunityRecovery,
      addRecovererCost,
      removeRecovererCost,
      createLot,
      addLotEvidence,
      verifyLotByManager,
      createConsolidation,
      reserveAtomic,
      scheduleDelivery,
      confirmDeliveryReception,
      requestDeliveryCorrection,
      rejectDelivery,
      confirmUtilization,
      resetDemoData,
    }),
    [
      state,
      firebaseLive,
      authProfile,
      authLoading,
      setRole,
      addReportPoint,
      removeReportPoint,
      saveVisionInspection,
      reviewVisionInspection,
      createOperationFromReport,
      addBuyerRequest,
      updateBuyerRequestStatus,
      participateInBuyerRequest,
      updateOperationStatus,
      simulateOpportunityRecovery,
      addRecovererCost,
      removeRecovererCost,
      createLot,
      addLotEvidence,
      verifyLotByManager,
      createConsolidation,
      reserveAtomic,
      scheduleDelivery,
      confirmDeliveryReception,
      requestDeliveryCorrection,
      rejectDelivery,
      confirmUtilization,
      resetDemoData,
    ],
  );

  return <DemoRepositoryContext.Provider value={value}>{children}</DemoRepositoryContext.Provider>;
}

export function useDemoRepository(): DemoRepositoryContextValue {
  const ctx = useContext(DemoRepositoryContext);
  if (!ctx) {
    throw new Error('useDemoRepository debe usarse dentro de DemoRepositoryProvider');
  }
  return ctx;
}
