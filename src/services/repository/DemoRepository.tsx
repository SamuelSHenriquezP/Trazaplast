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
import {
  subscribeFirebaseAuth,
  type AuthUserProfile,
} from '@/services/firebase/authService';
import { isFirebaseConfigured } from '@/services/firebase/firebaseConfig';
import {
  commitDeliveryReceptionBatch,
  patchDocument,
  removeDocument,
  reserveAtomicInFirestore,
  saveDocument,
  subscribeFirestoreCollections,
  syncPublicPassportDoc,
} from '@/services/firebase/firestoreRepository';
import { uploadEvidenceDataUrl } from '@/services/firebase/storageService';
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

export interface AtomicReservationResult {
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
  addReportPoint: (input: NewReportPointInput) => CitizenReport;
  removeReportPoint: (reportId: string) => void;
  saveVisionInspection: (inspection: VisionInspection) => void;
  reviewVisionInspection: (inspectionId: string, review: VisionHumanReview) => void;
  createOperationFromReport: (reportId: string, estimatedKg?: number) => RecoveryOperation | null;
  // Demanda industrial y Oportunidades
  addBuyerRequest: (input: NewBuyerRequestInput) => BuyerRequest;
  updateBuyerRequestStatus: (
    requestId: string,
    status: BuyerRequest['status'],
  ) => void;
  participateInBuyerRequest: (params: {
    buyerRequestId: string;
    estimatedKg: number;
    sectorId: string;
    zoneCategory: ZoneCategory;
    coords: Coordinates;
    observations?: string;
  }) => RecoveryOperation | null;
  updateOperationStatus: (
    operationId: string,
    status: RecoveryOperation['status'],
    opts?: { beforePhotoUrl?: string; afterPhotoUrl?: string },
  ) => void;
  simulateOpportunityRecovery: (opportunityId: string) => {
    createdLot: MaterialLot | null;
    grossCop: number;
  };
  // Costos del recuperador
  addRecovererCost: (input: {
    category: RecovererCostEntry['category'];
    amountCop: number;
    note: string;
    lotId?: string;
    operationId?: string;
  }) => RecovererCostEntry;
  removeRecovererCost: (costId: string) => void;
  // Lotes, evidencia, verificación y consolidación
  createLot: (input: NewLotInput) => MaterialLot;
  addLotEvidence: (lotId: string, evidence: Omit<LotEvidence, 'id' | 'capturedAt'>) => void;
  verifyLotByManager: (params: {
    lotId: string;
    verifiedMaterial: string;
    verifiedWeightKg: number;
    verifiedCleanliness: CleanlinessState;
    clearRiskFlag?: boolean;
    note?: string;
  }) => void;
  createConsolidation: (params: {
    buyerRequestId: string;
    lotIds: string[];
  }) => LotConsolidation | null;
  // Reservas atómicas
  reserveAtomic: (params: {
    buyerRequestId: string;
    lotId?: string;
    consolidationId?: string;
  }) => AtomicReservationResult;
  // Entregas y Panel del Gestor
  scheduleDelivery: (params: {
    buyerRequestId: string;
    lotId?: string;
    consolidationId?: string;
    receiverName: string;
    receiverOrganization: string;
    receiverDocsVerified: boolean;
    dispatchedKg: number;
    materialState: CleanlinessState;
    observations: string;
    evidence?: Omit<LotEvidence, 'id' | 'capturedAt'>;
  }) => DeliveryRecord | null;
  confirmDeliveryReception: (params: {
    deliveryId: string;
    receivedKg: number;
    materialState: CleanlinessState;
    observations: string;
    evidenceFileName?: string;
    evidenceDataUrl?: string;
  }) => void;
  requestDeliveryCorrection: (deliveryId: string, reason: string) => void;
  rejectDelivery: (deliveryId: string, reason: string) => void;
  confirmUtilization: (params: {
    deliveryId: string;
    evidenceFileName?: string;
    evidenceDataUrl?: string;
    observations?: string;
  }) => UtilizationConfirmResult;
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
    reports: INITIAL_REPORTS,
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
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoRepositoryState>;
      const role: UserRole =
        parsed.currentRole && parsed.currentRole in DEMO_USERS
          ? parsed.currentRole
          : 'RECUPERADOR';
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

export function DemoRepositoryProvider({ children }: { children: ReactNode }) {
  const firebaseLive = isFirebaseConfigured();
  const [authProfile, setAuthProfile] = useState<AuthUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(firebaseLive);
  const [state, setState] = useState<DemoRepositoryState>(() =>
    firebaseLive
      ? {
          currentRole: 'RECUPERADOR',
          currentUser: DEMO_USERS.RECUPERADOR,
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
  stateRef.current = state;

  useEffect(() => {
    if (!firebaseLive) return;
    const unsubAuth = subscribeFirebaseAuth((profile) => {
      setAuthProfile(profile);
      setAuthLoading(false);
      if (profile) {
        setState((prev) => ({
          ...prev,
          currentRole: profile.role,
          currentUser: {
            id: profile.uid,
            displayName: profile.displayName,
            role: profile.role,
            organizationName: profile.organizationName,
            badgeText: profile.badgeText,
            isDemo: true,
          },
        }));
      }
    });
    const unsubDb = subscribeFirestoreCollections((patch) => {
      setState((prev) => {
        const next = { ...prev, ...patch };
        stateRef.current = next;
        return next;
      });
    });
    return () => {
      unsubAuth();
      unsubDb();
    };
  }, [firebaseLive]);

  const commit = useCallback(
    (updater: (prev: DemoRepositoryState) => DemoRepositoryState) => {
      setState((prev) => {
        const next = updater(prev);
        stateRef.current = next;
        if (!firebaseLive) persistState(next);
        return next;
      });
    },
    [firebaseLive],
  );

  const setRole = useCallback(
    (role: UserRole) => {
      commit((prev) => ({
        ...prev,
        currentRole: role,
        currentUser: DEMO_USERS[role],
      }));
    },
    [commit],
  );

  const addReportPoint = useCallback(
    (input: NewReportPointInput): CitizenReport => {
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
        aiRecommendation: input.aiRecommendation,
        aiSimulated: input.aiSimulated,
        reportedBy: stateRef.current.currentUser.displayName,
        reportedAt: new Date().toISOString(),
        isDemo: false,
      };

      commit((prev) => ({
        ...prev,
        reports: [created, ...prev.reports],
      }));

      if (firebaseLive) {
        void (async () => {
          const uploadedUrl = input.photoDataUrl
            ? await uploadEvidenceDataUrl({
                folder: 'reports',
                entityId: created.id,
                fileName: `${created.code}.jpg`,
                dataUrl: input.photoDataUrl,
              })
            : undefined;
          await saveDocument('reports', created.id, {
            ...created,
            photoDataUrl: uploadedUrl,
            reportedByUid: authProfile?.uid ?? null,
          });
        })();
      }

      return created;
    },
    [commit, firebaseLive, authProfile],
  );

  const removeReportPoint = useCallback(
    (reportId: string) => {
      commit((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== reportId),
      }));
      if (firebaseLive) void removeDocument('reports', reportId);
    },
    [commit, firebaseLive],
  );

  const saveVisionInspection = useCallback(
    (inspection: VisionInspection) => {
      commit((prev) => ({
        ...prev,
        inspections: [inspection, ...prev.inspections.filter((i) => i.id !== inspection.id)],
        reports: inspection.reportId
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
      if (firebaseLive) {
        void saveDocument('inspections', inspection.id, inspection);
        if (inspection.reportId) {
          const updatedRep = stateRef.current.reports.find((r) => r.id === inspection.reportId);
          if (updatedRep) void saveDocument('reports', updatedRep.id, updatedRep);
        }
      }
    },
    [commit, firebaseLive],
  );

  const reviewVisionInspection = useCallback(
    (inspectionId: string, review: VisionHumanReview) => {
      commit((prev) => ({
        ...prev,
        inspections: prev.inspections.map((ins) =>
          ins.id === inspectionId ? { ...ins, humanReview: review } : ins,
        ),
      }));
      if (firebaseLive) void patchDocument('inspections', inspectionId, { humanReview: review });
    },
    [commit, firebaseLive],
  );

  const createOperationFromReport = useCallback(
    (reportId: string, estimatedKg = 25): RecoveryOperation | null => {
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

      commit((prev) => ({
        ...prev,
        opportunities: [op, ...prev.opportunities],
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? { ...r, reportStatus: 'disponible_recuperacion', mapStatus: 'pendiente' }
            : r,
        ),
      }));
      if (firebaseLive) {
        void saveDocument('recoveryOperations', op.id, op);
        void patchDocument('reports', reportId, {
          reportStatus: 'disponible_recuperacion',
          mapStatus: 'pendiente',
        });
      }
      return op;
    },
    [commit, firebaseLive],
  );

  const addBuyerRequest = useCallback(
    (input: NewBuyerRequestInput): BuyerRequest => {
      const created: BuyerRequest = {
        id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: `DEM-${String(Math.floor(100 + Math.random() * 900))}`,
        buyerOrganizationId: stateRef.current.currentUser.organizationId ?? 'org-comprador',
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
      commit((prev) => ({
        ...prev,
        buyerRequests: [created, ...prev.buyerRequests],
      }));
      if (firebaseLive) void saveDocument('buyerRequests', created.id, created);
      return created;
    },
    [commit, firebaseLive],
  );

  const updateBuyerRequestStatus = useCallback(
    (requestId: string, status: BuyerRequest['status']) => {
      commit((prev) => ({
        ...prev,
        buyerRequests: prev.buyerRequests.map((r) =>
          r.id === requestId ? { ...r, status } : r,
        ),
      }));
      if (firebaseLive) void patchDocument('buyerRequests', requestId, { status });
    },
    [commit, firebaseLive],
  );

  const participateInBuyerRequest = useCallback(
    (params: {
      buyerRequestId: string;
      estimatedKg: number;
      sectorId: string;
      zoneCategory: ZoneCategory;
      coords: Coordinates;
      observations?: string;
    }): RecoveryOperation | null => {
      const req = stateRef.current.buyerRequests.find((r) => r.id === params.buyerRequestId);
      if (!req) return null;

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
        estimatedKg: Math.max(1, params.estimatedKg),
        pricePerKgCop: req.pricePerKgCop,
        status: 'asignada',
        assignedRecovererName: stateRef.current.currentUser.displayName,
        observations:
          params.observations?.trim() ||
          `Participación comprometida para ${req.buyerName} (${req.deliveryPoint.name}).`,
        isDemo: req.isDemo,
        createdAt: new Date().toISOString(),
      };

      commit((prev) => ({
        ...prev,
        opportunities: [op, ...prev.opportunities],
        buyerRequests: prev.buyerRequests.map((r) =>
          r.id === req.id
            ? {
                ...r,
                committedKg: r.committedKg + op.estimatedKg,
                status: r.status === 'abierta' ? 'en_cumplimiento' : r.status,
              }
            : r,
        ),
      }));
      if (firebaseLive) {
        void saveDocument('recoveryOperations', op.id, op);
        void patchDocument('buyerRequests', req.id, {
          committedKg: req.committedKg + op.estimatedKg,
          status: req.status === 'abierta' ? 'en_cumplimiento' : req.status,
        });
      }
      return op;
    },
    [commit, firebaseLive],
  );

  const updateOperationStatus = useCallback(
    (
      operationId: string,
      status: RecoveryOperation['status'],
      opts?: { beforePhotoUrl?: string; afterPhotoUrl?: string },
    ) => {
      commit((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((op) =>
          op.id === operationId
            ? {
                ...op,
                status,
                assignedRecovererName:
                  op.assignedRecovererName ?? prev.currentUser.displayName,
                beforePhotoUrl: opts?.beforePhotoUrl ?? op.beforePhotoUrl,
                afterPhotoUrl: opts?.afterPhotoUrl ?? op.afterPhotoUrl,
              }
            : op,
        ),
      }));
      if (firebaseLive) {
        void patchDocument('recoveryOperations', operationId, {
          status,
          ...(opts?.beforePhotoUrl ? { beforePhotoUrl: opts.beforePhotoUrl } : {}),
          ...(opts?.afterPhotoUrl ? { afterPhotoUrl: opts.afterPhotoUrl } : {}),
        });
      }
    },
    [commit, firebaseLive],
  );

  const simulateOpportunityRecovery = useCallback(
    (opportunityId: string) => {
      const target = stateRef.current.opportunities.find((op) => op.id === opportunityId);
      if (!target || target.status === 'completada') {
        return { createdLot: null, grossCop: 0 };
      }

      const lotNum = String(stateRef.current.lots.length + 22).padStart(5, '0');
      const newLot: MaterialLot = {
        id: `lot-demo-${Date.now()}`,
        code: `TP-${lotNum}`,
        publicToken: `trzp-pub-${Math.random().toString(36).slice(2, 10)}`,
        sourceOperationIds: [target.id],
        buyerRequestId: target.buyerRequestId,
        sectorId: target.sectorId,
        zoneCategory: target.zoneCategory,
        coords: target.coords,
        materialCatalogId: 'pet_clear_bottle',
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
        evidence: [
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
        isDemo: target.isDemo,
        createdAt: new Date().toISOString(),
      };

      const grossCop = Math.round(target.estimatedKg * target.pricePerKgCop);

      commit((prev) => ({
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
                    reportStatus: 'recuperacion_registrada' as const,
                  }
                : rep,
            )
          : prev.reports,
        buyerRequests: target.buyerRequestId
          ? prev.buyerRequests.map((req) =>
              req.id === target.buyerRequestId
                ? { ...req, committedKg: req.committedKg + target.estimatedKg }
                : req,
            )
          : prev.buyerRequests,
        lots: [newLot, ...prev.lots],
      }));

      return { createdLot: newLot, grossCop };
    },
    [commit],
  );

  const addRecovererCost = useCallback(
    (input: {
      category: RecovererCostEntry['category'];
      amountCop: number;
      note: string;
      lotId?: string;
      operationId?: string;
    }): RecovererCostEntry => {
      const entry: RecovererCostEntry = {
        id: `cost-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        category: input.category,
        amountCop: Math.max(0, Math.round(input.amountCop)),
        note: input.note.trim() || 'Costo operativo registrado',
        lotId: input.lotId,
        operationId: input.operationId,
        createdAt: new Date().toISOString(),
      };
      commit((prev) => ({ ...prev, costs: [entry, ...prev.costs] }));
      if (firebaseLive) void saveDocument('recovererCosts', entry.id, entry);
      return entry;
    },
    [commit, firebaseLive],
  );

  const removeRecovererCost = useCallback(
    (costId: string) => {
      commit((prev) => ({ ...prev, costs: prev.costs.filter((c) => c.id !== costId) }));
      if (firebaseLive) void removeDocument('recovererCosts', costId);
    },
    [commit, firebaseLive],
  );

  const createLot = useCallback(
    (input: NewLotInput): MaterialLot => {
      const num = String(stateRef.current.lots.length + 22).padStart(5, '0');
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
        code: `TP-${num}`,
        publicToken: `trzp-pub-${Math.random().toString(36).slice(2, 10)}`,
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
        isDemo: false,
        createdAt: new Date().toISOString(),
      };

      commit((prev) => ({
        ...prev,
        lots: [created, ...prev.lots],
        opportunities:
          input.sourceOperationIds && input.sourceOperationIds.length > 0
            ? prev.opportunities.map((op) =>
                input.sourceOperationIds?.includes(op.id)
                  ? { ...op, status: 'completada' as const }
                  : op,
              )
            : prev.opportunities,
      }));
      if (firebaseLive) {
        void (async () => {
          const uploadedUrl = input.evidencePhotoUrl
            ? await uploadEvidenceDataUrl({
                folder: 'lots',
                entityId: created.id,
                fileName: input.evidenceFileName ?? `${created.code}.jpg`,
                dataUrl: input.evidencePhotoUrl,
              })
            : undefined;
          const lotToSave = uploadedUrl
            ? {
                ...created,
                ownerUid: authProfile?.uid ?? null,
                evidence: created.evidence?.map((ev) => ({ ...ev, dataUrl: uploadedUrl })),
              }
            : { ...created, ownerUid: authProfile?.uid ?? null };
          await saveDocument('lots', created.id, lotToSave);
          await syncPublicPassportDoc({ lot: created });
        })();
      }
      return created;
    },
    [commit, firebaseLive, authProfile],
  );

  const addLotEvidence = useCallback(
    (lotId: string, evidence: Omit<LotEvidence, 'id' | 'capturedAt'>) => {
      const ev: LotEvidence = {
        ...evidence,
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        capturedAt: new Date().toISOString(),
      };
      commit((prev) => ({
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
      if (firebaseLive) {
        void (async () => {
          const uploadedUrl = ev.dataUrl
            ? await uploadEvidenceDataUrl({
                folder: 'lots',
                entityId: lotId,
                fileName: ev.fileName,
                dataUrl: ev.dataUrl,
              })
            : undefined;
          const updatedLot = stateRef.current.lots.find((l) => l.id === lotId);
          if (updatedLot) {
            const syncedLot = uploadedUrl
              ? {
                  ...updatedLot,
                  evidence: updatedLot.evidence?.map((e) =>
                    e.id === ev.id ? { ...e, dataUrl: uploadedUrl } : e,
                  ),
                }
              : updatedLot;
            await saveDocument('lots', lotId, syncedLot);
            await syncPublicPassportDoc({ lot: syncedLot });
          }
        })();
      }
    },
    [commit, firebaseLive],
  );

  const verifyLotByManager = useCallback(
    (params: {
      lotId: string;
      verifiedMaterial: string;
      verifiedWeightKg: number;
      verifiedCleanliness: CleanlinessState;
      clearRiskFlag?: boolean;
      note?: string;
    }) => {
      commit((prev) => ({
        ...prev,
        lots: prev.lots.map((l) =>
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
        ),
      }));
      if (firebaseLive) {
        const updatedLot = stateRef.current.lots.find((l) => l.id === params.lotId);
        if (updatedLot) {
          void saveDocument('lots', updatedLot.id, updatedLot);
          void syncPublicPassportDoc({ lot: updatedLot });
        }
      }
    },
    [commit, firebaseLive],
  );

  const createConsolidation = useCallback(
    (params: { buyerRequestId: string; lotIds: string[] }): LotConsolidation | null => {
      const uniqueIds = Array.from(new Set(params.lotIds));
      const members = uniqueIds
        .map((id) => stateRef.current.lots.find((l) => l.id === id))
        .filter((l): l is MaterialLot => Boolean(l) && l?.status === 'disponible');
      if (members.length < 2) return null;

      const totalDeclaredKg = members.reduce((s, l) => s + l.declaredWeightKg, 0);
      const totalVerifiedKg = members.reduce((s, l) => s + (l.verifiedWeightKg ?? 0), 0);
      const denominator = totalVerifiedKg > 0 ? totalVerifiedKg : totalDeclaredKg;

      const shares = members.map((l) => {
        const kg = totalVerifiedKg > 0 ? (l.verifiedWeightKg ?? l.declaredWeightKg) : l.declaredWeightKg;
        return {
          lotId: l.id,
          lotCode: l.code,
          responsibleName: l.responsibleName,
          kg,
          shareRatio: denominator > 0 ? kg / denominator : 1 / members.length,
        };
      });

      const cons: LotConsolidation = {
        id: `cons-${Date.now()}`,
        code: `CONS-${String(stateRef.current.consolidations.length + 1).padStart(3, '0')}`,
        buyerRequestId: params.buyerRequestId,
        lotIds: members.map((m) => m.id),
        shares,
        totalDeclaredKg: Math.round(totalDeclaredKg * 10) / 10,
        totalVerifiedKg: Math.round(totalVerifiedKg * 10) / 10,
        status: 'abierta',
        createdAt: new Date().toISOString(),
      };

      commit((prev) => ({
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
                    detail: `Participación proporcional: ${Math.round((shares.find((s) => s.lotId === l.id)?.shareRatio ?? 0) * 100)} %.`,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));

      if (firebaseLive) {
        void saveDocument('lotConsolidations', cons.id, cons);
        for (const lid of cons.lotIds) {
          const updatedLot = stateRef.current.lots.find((l) => l.id === lid);
          if (updatedLot) void saveDocument('lots', lid, updatedLot);
        }
      }

      return cons;
    },
    [commit, firebaseLive],
  );

  // Transacción atómica en memoria/localStorage para impedir dobles reservas
  const reserveAtomic = useCallback(
    (params: {
      buyerRequestId: string;
      lotId?: string;
      consolidationId?: string;
    }): AtomicReservationResult => {
      const snap = stateRef.current;
      const req = snap.buyerRequests.find((r) => r.id === params.buyerRequestId);
      if (!req) return { ok: false, error: 'Solicitud industrial no encontrada.' };

      if (params.lotId) {
        const lot = snap.lots.find((l) => l.id === params.lotId);
        if (!lot) return { ok: false, error: 'Lote no encontrado.' };
        const alreadyReserved =
          lot.status === 'reservado' ||
          lot.status === 'entregado' ||
          lot.status === 'aprovechamiento_confirmado' ||
          snap.reservations.some(
            (r) => r.lotId === lot.id && r.status === 'activa',
          );
        if (alreadyReserved) {
          return {
            ok: false,
            error: `El lote ${lot.code} ya cuenta con una reserva activa o fue entregado. Doble reserva bloqueada.`,
          };
        }

        const reservedKg = lot.verifiedWeightKg ?? lot.declaredWeightKg;
        const reservation: Reservation = {
          id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          code: `RES-${String(snap.reservations.length + 1).padStart(4, '0')}`,
          buyerRequestId: req.id,
          lotId: lot.id,
          reservedKg,
          pricePerKgCop: req.pricePerKgCop,
          status: 'activa',
          createdBy: snap.currentUser.displayName,
          createdAt: new Date().toISOString(),
        };

        commit((prev) => ({
          ...prev,
          reservations: [reservation, ...prev.reservations],
          lots: prev.lots.map((l) =>
            l.id === lot.id
              ? {
                  ...l,
                  status: 'reservado' as const,
                  buyerRequestId: req.id,
                  reservationId: reservation.id,
                  events: [
                    ...(l.events ?? []),
                    makeEvent({
                      type: 'reservado',
                      title: `Reserva atómica ${reservation.code}`,
                      detail: `Reservado (${reservedKg} kg) para ${req.buyerName} (${req.code}).`,
                      actorRole: prev.currentRole,
                      actorLabel: prev.currentUser.displayName,
                    }),
                  ],
                }
              : l,
          ),
          buyerRequests: prev.buyerRequests.map((r) =>
            r.id === req.id
              ? { ...r, committedKg: r.committedKg + reservedKg, status: 'en_cumplimiento' }
              : r,
          ),
        }));

        if (firebaseLive) {
          void reserveAtomicInFirestore({
            reservation,
            buyerRequestId: req.id,
            lotId: lot.id,
            affectedLotIds: [lot.id],
          });
        }

        return { ok: true, reservation };
      }

      if (params.consolidationId) {
        const cons = snap.consolidations.find((c) => c.id === params.consolidationId);
        if (!cons) return { ok: false, error: 'Consolidado no encontrado.' };
        const alreadyReserved =
          cons.status === 'reservada' ||
          cons.status === 'entregada' ||
          cons.status === 'aprovechamiento_confirmado' ||
          snap.reservations.some(
            (r) => r.consolidationId === cons.id && r.status === 'activa',
          );
        if (alreadyReserved) {
          return {
            ok: false,
            error: `El consolidado ${cons.code} ya está reservado. Doble reserva bloqueada.`,
          };
        }

        const reservedKg =
          cons.totalVerifiedKg > 0 ? cons.totalVerifiedKg : cons.totalDeclaredKg;
        const reservation: Reservation = {
          id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          code: `RES-${String(snap.reservations.length + 1).padStart(4, '0')}`,
          buyerRequestId: req.id,
          consolidationId: cons.id,
          reservedKg,
          pricePerKgCop: req.pricePerKgCop,
          status: 'activa',
          createdBy: snap.currentUser.displayName,
          createdAt: new Date().toISOString(),
        };

        commit((prev) => ({
          ...prev,
          reservations: [reservation, ...prev.reservations],
          consolidations: prev.consolidations.map((c) =>
            c.id === cons.id
              ? { ...c, status: 'reservada' as const, reservationId: reservation.id }
              : c,
          ),
          lots: prev.lots.map((l) =>
            cons.lotIds.includes(l.id)
              ? {
                  ...l,
                  status: 'reservado' as const,
                  reservationId: reservation.id,
                  events: [
                    ...(l.events ?? []),
                    makeEvent({
                      type: 'reservado',
                      title: `Consolidado ${cons.code} reservado (${reservation.code})`,
                      detail: `Reserva atómica para ${req.buyerName} (${req.code}).`,
                      actorRole: prev.currentRole,
                      actorLabel: prev.currentUser.displayName,
                    }),
                  ],
                }
              : l,
          ),
          buyerRequests: prev.buyerRequests.map((r) =>
            r.id === req.id
              ? { ...r, committedKg: r.committedKg + reservedKg, status: 'en_cumplimiento' }
              : r,
          ),
        }));

        if (firebaseLive) {
          void reserveAtomicInFirestore({
            reservation,
            buyerRequestId: req.id,
            consolidationId: cons.id,
            affectedLotIds: cons.lotIds,
          });
        }

        return { ok: true, reservation };
      }

      return { ok: false, error: 'Debes indicar un lote o consolidado para reservar.' };
    },
    [commit, firebaseLive],
  );

  const scheduleDelivery = useCallback(
    (params: {
      buyerRequestId: string;
      lotId?: string;
      consolidationId?: string;
      receiverName: string;
      receiverOrganization: string;
      receiverDocsVerified: boolean;
      dispatchedKg: number;
      materialState: CleanlinessState;
      observations: string;
      evidence?: Omit<LotEvidence, 'id' | 'capturedAt'>;
    }): DeliveryRecord | null => {
      const delivery: DeliveryRecord = {
        id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: `ENT-${String(stateRef.current.deliveries.length + 1).padStart(4, '0')}`,
        buyerRequestId: params.buyerRequestId,
        lotId: params.lotId,
        consolidationId: params.consolidationId,
        deliveryResponsible: stateRef.current.currentUser.displayName,
        receiverName: params.receiverName,
        receiverOrganization: params.receiverOrganization,
        receiverDocsVerified: params.receiverDocsVerified,
        date: new Date().toISOString(),
        dispatchedKg: Math.max(0.1, params.dispatchedKg),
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

      const targetLotIds = params.consolidationId
        ? stateRef.current.consolidations.find((c) => c.id === params.consolidationId)?.lotIds ?? []
        : params.lotId
          ? [params.lotId]
          : [];

      commit((prev) => ({
        ...prev,
        deliveries: [delivery, ...prev.deliveries],
        lots: prev.lots.map((l) =>
          targetLotIds.includes(l.id)
            ? {
                ...l,
                events: [
                  ...(l.events ?? []),
                  makeEvent({
                    type: 'entrega_programada',
                    title: `Entrega programada (${delivery.code})`,
                    detail: `Despacho de ${delivery.dispatchedKg} kg hacia ${delivery.receiverOrganization}.`,
                    actorRole: prev.currentRole,
                    actorLabel: prev.currentUser.displayName,
                  }),
                ],
              }
            : l,
        ),
      }));

      if (firebaseLive) {
        void saveDocument('deliveries', delivery.id, delivery);
        for (const lid of targetLotIds) {
          const updatedLot = stateRef.current.lots.find((l) => l.id === lid);
          if (updatedLot) void saveDocument('lots', lid, updatedLot);
        }
      }

      return delivery;
    },
    [commit, firebaseLive],
  );

  const confirmDeliveryReception = useCallback(
    (params: {
      deliveryId: string;
      receivedKg: number;
      materialState: CleanlinessState;
      observations: string;
      evidenceFileName?: string;
      evidenceDataUrl?: string;
    }) => {
      const target = stateRef.current.deliveries.find((d) => d.id === params.deliveryId);
      if (!target) return;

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

      commit((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === params.deliveryId
            ? {
                ...d,
                receivedKg: Math.max(0.1, params.receivedKg),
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
          (target.lotId && r.lotId === target.lotId) ||
          (target.consolidationId && r.consolidationId === target.consolidationId)
            ? { ...r, status: 'entregada' as const }
            : r,
        ),
        buyerRequests: prev.buyerRequests.map((r) => {
          if (r.id !== target.buyerRequestId) return r;
          const nextFulfilled = Math.round((r.fulfilledKg + params.receivedKg) * 10) / 10;
          return {
            ...r,
            fulfilledKg: nextFulfilled,
            status: nextFulfilled >= r.targetQuantityKg ? 'completada' : 'en_cumplimiento',
          };
        }),
        lots: prev.lots.map((l) => {
          if (!affectedLotIds.includes(l.id)) return l;
          const share = cons?.shares.find((s) => s.lotId === l.id);
          const receivedForLot = share
            ? Math.round(params.receivedKg * share.shareRatio * 10) / 10
            : params.receivedKg;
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

      if (firebaseLive) {
        const snap = stateRef.current;
        const updatedDelivery = snap.deliveries.find((d) => d.id === params.deliveryId);
        const updatedReq = snap.buyerRequests.find((r) => r.id === target.buyerRequestId);
        const updatedCons = cons
          ? snap.consolidations.find((c) => c.id === cons.id)
          : undefined;
        const updatedLots = snap.lots.filter((l) => affectedLotIds.includes(l.id));
        if (updatedDelivery) {
          void commitDeliveryReceptionBatch({
            delivery: updatedDelivery,
            updatedBuyerRequest: updatedReq,
            updatedConsolidation: updatedCons,
            updatedLots,
          });
        }
      }
    },
    [commit, firebaseLive],
  );

  const requestDeliveryCorrection = useCallback(
    (deliveryId: string, reason: string) => {
      const target = stateRef.current.deliveries.find((d) => d.id === deliveryId);
      if (!target) return;
      commit((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId
            ? { ...d, status: 'correccion_solicitada' as const, rejectionReason: reason }
            : d,
        ),
        lots: prev.lots.map((l) =>
          l.id === target.lotId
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
      if (firebaseLive) {
        void patchDocument('deliveries', deliveryId, {
          status: 'correccion_solicitada',
          rejectionReason: reason,
        });
      }
    },
    [commit, firebaseLive],
  );

  const rejectDelivery = useCallback(
    (deliveryId: string, reason: string) => {
      const target = stateRef.current.deliveries.find((d) => d.id === deliveryId);
      if (!target) return;
      commit((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId
            ? { ...d, status: 'rechazada' as const, rejectionReason: reason }
            : d,
        ),
        lots: prev.lots.map((l) =>
          l.id === target.lotId
            ? {
                ...l,
                status: 'disponible' as const,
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
      if (firebaseLive) {
        void patchDocument('deliveries', deliveryId, {
          status: 'rechazada',
          rejectionReason: reason,
        });
        if (target.lotId) {
          const updatedLot = stateRef.current.lots.find((l) => l.id === target.lotId);
          if (updatedLot) void saveDocument('lots', updatedLot.id, updatedLot);
        }
      }
    },
    [commit, firebaseLive],
  );

  // BLOQUEO ESTRICTO: jamás confirmar aprovechamiento sin evidencia adjunta
  const confirmUtilization = useCallback(
    (params: {
      deliveryId: string;
      evidenceFileName?: string;
      evidenceDataUrl?: string;
      observations?: string;
    }): UtilizationConfirmResult => {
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

      commit((prev) => ({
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
              c.id === cons.id
                ? { ...c, status: 'aprovechamiento_confirmado' as const }
                : c,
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

      if (firebaseLive) {
        void (async () => {
          const uploadedUrl = params.evidenceDataUrl
            ? await uploadEvidenceDataUrl({
                folder: 'deliveries',
                entityId: params.deliveryId,
                fileName: ev.fileName,
                dataUrl: params.evidenceDataUrl,
              })
            : undefined;
          const snap = stateRef.current;
          const updatedDel = snap.deliveries.find((d) => d.id === params.deliveryId);
          if (updatedDel) {
            const syncedDel = uploadedUrl
              ? {
                  ...updatedDel,
                  utilizationEvidence: updatedDel.utilizationEvidence?.map((u) =>
                    u.id === ev.id ? { ...u, dataUrl: uploadedUrl } : u,
                  ),
                }
              : updatedDel;
            await saveDocument('deliveries', syncedDel.id, syncedDel);
            for (const lid of affectedLotIds) {
              const updatedLot = snap.lots.find((l) => l.id === lid);
              if (updatedLot) {
                await saveDocument('lots', lid, updatedLot);
                await syncPublicPassportDoc({
                  lot: updatedLot,
                  delivery: syncedDel,
                  buyerRequest:
                    snap.buyerRequests.find((r) => r.id === syncedDel.buyerRequestId) ?? null,
                });
              }
            }
          }
        })();
      }

      return { ok: true };
    },
    [commit, firebaseLive],
  );

  const resetDemoData = useCallback(() => {
    const fresh = createFreshDemoState(stateRef.current.currentRole);
    stateRef.current = fresh;
    persistState(fresh);
    setState(fresh);
  }, []);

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

  return (
    <DemoRepositoryContext.Provider value={value}>
      {children}
    </DemoRepositoryContext.Provider>
  );
}

export function useDemoRepository(): DemoRepositoryContextValue {
  const ctx = useContext(DemoRepositoryContext);
  if (!ctx) {
    throw new Error('useDemoRepository debe usarse dentro de DemoRepositoryProvider');
  }
  return ctx;
}
