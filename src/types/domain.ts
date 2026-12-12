import { z } from 'zod';

export const UserRoleSchema = z.enum([
  'GENERADOR',
  'ALIADO',
  'CIUDADANO',
  'RECUPERADOR',
  'GESTOR',
  'COMPRADOR',
  'ADMINISTRADOR',
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const ZoneCategorySchema = z.enum(['playa', 'canal', 'zona_turistica']);
export type ZoneCategory = z.infer<typeof ZoneCategorySchema>;

export const MapPointStatusSchema = z.enum([
  'urgente_riesgo',
  'pendiente',
  'en_recuperacion',
  'entregado',
  'aprovechamiento_confirmado',
  'pendiente_validacion',
]);
export type MapPointStatus = z.infer<typeof MapPointStatusSchema>;

export const RequestFrequencySchema = z.enum(['unica', 'semanal', 'quincenal', 'mensual']);
export type RequestFrequency = z.infer<typeof RequestFrequencySchema>;

export const CleanlinessStateSchema = z.enum(['limpio', 'requiere_limpieza', 'contaminado']);
export type CleanlinessState = z.infer<typeof CleanlinessStateSchema>;

export interface MaterialCatalogItem {
  id: string;
  label: string;
  resinCode: string;
  defaultColor: string;
  defaultPresentation: string;
  active: boolean;
}

export const MATERIAL_CATALOG: MaterialCatalogItem[] = [
  {
    id: 'pet_clear_bottle',
    label: 'PET transparente (botellas)',
    resinCode: 'PET #1',
    defaultColor: 'Transparente',
    defaultPresentation: 'Compactado o en sacos',
    active: true,
  },
  {
    id: 'pet_colored_bottle',
    label: 'PET color (verde / ámbar)',
    resinCode: 'PET #1',
    defaultColor: 'Verde / Ámbar',
    defaultPresentation: 'En sacos sin líquido',
    active: true,
  },
  {
    id: 'hdpe_rigid',
    label: 'HDPE rígido (envases)',
    resinCode: 'HDPE #2',
    defaultColor: 'Mixto',
    defaultPresentation: 'Enjuagado y separado',
    active: true,
  },
  {
    id: 'pp_packaging',
    label: 'PP tapas y empaques',
    resinCode: 'PP #5',
    defaultColor: 'Mixto',
    defaultPresentation: 'Limpio en sacos',
    active: true,
  },
];

export interface Coordinates {
  lon: number;
  lat: number;
}

export interface DemoUser {
  id: string;
  displayName: string;
  role: UserRole;
  organizationId?: string;
  organizationName: string;
  badgeText: string;
  isDemo: boolean;
}

export interface TerritorialZone {
  id: string;
  name: string;
  zoneCategory: ZoneCategory;
  categoryLabel: string;
  description: string;
  center: [number, number];
  camera: {
    center: [number, number];
    zoom: number;
    pitch: number;
    bearing: number;
  };
}

export interface DeliveryPoint {
  name: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  schedule: string;
  conditions: string;
}

export interface BuyerRequest {
  lastDeliveryId?: string;
  lastReservationId?: string;
  id: string;
  code: string;
  buyerOrganizationId: string;
  buyerName: string;
  materialCatalogId: string;
  materialLabel: string;
  color?: string;
  presentation?: string;
  cleanlinessRequired?: 'limpio' | 'requiere_limpieza' | 'cualquiera';
  requirements: string[];
  targetQuantityKg: number;
  minBatchKg: number;
  frequency: RequestFrequency;
  pricePerKgCop: number;
  isPriceDemoReference: boolean;
  deliveryPoint: DeliveryPoint;
  committedKg: number;
  fulfilledKg: number;
  status: 'abierta' | 'en_cumplimiento' | 'completada' | 'pausada';
  isDemo: boolean;
  createdAt: string;
}

export interface CitizenReport {
  reportedByUid?: string;
  recoveryOperationId?: string;
  id: string;
  code: string;
  title: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  declaredMaterial: string;
  description: string;
  photoDataUrl?: string;
  photoConsent?: boolean;
  mapStatus: MapPointStatus;
  reportStatus:
    | 'borrador'
    | 'reportado'
    | 'en_analisis'
    | 'pendiente_revision'
    | 'disponible_recuperacion'
    | 'en_recuperacion'
    | 'recuperacion_registrada'
    | 'cerrado';
  aiInspectionId?: string;
  aiSummary?: string;
  aiMaterial?: string;
  aiRecommendation?: string;
  aiSimulated?: boolean;
  reportedBy?: string;
  reportedAt: string;
  isDemo: boolean;
}

export interface RecoveryOperation {
  committedKg?: number;
  id: string;
  code: string;
  title: string;
  reportId?: string;
  buyerRequestId?: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  priority: 'alta' | 'media' | 'baja';
  expectedMaterial: string;
  estimatedKg: number;
  pricePerKgCop: number;
  status:
    'disponible' | 'asignada' | 'en_proceso' | 'completada' | 'cancelada' | 'requiere_revision';
  assignedRecovererName?: string;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  observations: string;
  isDemo: boolean;
  createdAt: string;
}

export interface LotEvidence {
  id: string;
  kind: 'recuperacion_antes' | 'recuperacion_despues' | 'lote' | 'entrega' | 'aprovechamiento';
  label: string;
  fileName: string;
  dataUrl?: string;
  capturedAt: string;
  uploadedBy: string;
}

export interface LotCheck {
  id: string;
  criterion: string;
  status: 'cumple' | 'no_cumple' | 'pendiente_verificacion';
  verifiedBy?: string;
  verifiedAt?: string;
  note?: string;
}

export interface LotEvent {
  id: string;
  type:
    | 'creado'
    | 'evidencia_adjunta'
    | 'verificado_gestor'
    | 'consolidado'
    | 'reservado'
    | 'entrega_programada'
    | 'recepcion_confirmada'
    | 'correccion_solicitada'
    | 'rechazado'
    | 'aprovechamiento_confirmado';
  title: string;
  detail: string;
  actorRole: UserRole;
  actorLabel: string;
  at: string;
}

export interface MaterialLot {
  ownerUid?: string;
  committedKg?: number;
  id: string;
  code: string;
  publicToken: string;
  sourceOperationIds: string[];
  buyerRequestId?: string;
  reservationId?: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  materialCatalogId?: string;
  declaredMaterial: string;
  verifiedMaterial?: string;
  color: string;
  presentation?: string;
  cleanliness?: CleanlinessState;
  verifiedCleanliness?: CleanlinessState;
  hasRiskFlag?: boolean;
  declaredWeightKg: number;
  verifiedWeightKg?: number;
  pricePerKgCop?: number;
  responsibleName: string;
  organizationName?: string;
  status:
    | 'borrador'
    | 'disponible'
    | 'consolidado'
    | 'reservado'
    | 'entregado'
    | 'aprovechamiento_confirmado';
  consolidationId?: string;
  evidence?: LotEvidence[];
  checks?: LotCheck[];
  events?: LotEvent[];
  isDemo: boolean;
  createdAt: string;
}

export interface ConsolidationShare {
  lotId: string;
  lotCode: string;
  responsibleName: string;
  kg: number;
  shareRatio: number;
}

export interface LotConsolidation {
  id: string;
  code: string;
  buyerRequestId: string;
  lotIds: string[];
  shares: ConsolidationShare[];
  totalDeclaredKg: number;
  totalVerifiedKg: number;
  status: 'abierta' | 'lista' | 'reservada' | 'entregada' | 'aprovechamiento_confirmado';
  reservationId?: string;
  createdAt: string;
}

export interface Reservation {
  previousCommitmentKg?: number;
  id: string;
  code: string;
  buyerRequestId: string;
  lotId?: string;
  consolidationId?: string;
  reservedKg: number;
  pricePerKgCop: number;
  status: 'activa' | 'entregada' | 'cancelada';
  createdBy: string;
  createdAt: string;
}

export interface DeliveryRecord {
  reservationId?: string;
  id: string;
  code: string;
  buyerRequestId: string;
  lotId?: string;
  consolidationId?: string;
  deliveryResponsible: string;
  receiverName: string;
  receiverOrganization: string;
  receiverDocsVerified: boolean;
  date: string;
  dispatchedKg: number;
  receivedKg: number;
  materialState: CleanlinessState;
  evidence: LotEvidence[];
  observations: string;
  status:
    | 'programada'
    | 'recibida'
    | 'correccion_solicitada'
    | 'rechazada'
    | 'aprovechamiento_confirmado';
  rejectionReason?: string;
  utilizationEvidence?: LotEvidence[];
  utilizationConfirmedAt?: string;
  createdAt: string;
}

export interface RecovererCostEntry {
  ownerUid?: string;
  id: string;
  lotId?: string;
  operationId?: string;
  category: 'transporte' | 'limpieza' | 'empaque' | 'otro';
  amountCop: number;
  note: string;
  createdAt: string;
}

export interface VisionBoundingBox {
  id: string;
  label: string;
  category: 'plastico' | 'contaminante' | 'riesgo' | 'otro';
  /** Coordenadas normalizadas aproximadas 0..100 (%) */
  x: number;
  y: number;
  width: number;
  height: number;
  note: string;
}

export interface VisionHumanReview {
  reviewedBy: string;
  reviewedAt: string;
  decision: 'aprobado' | 'corregido' | 'requiere_inspeccion_campo';
  notes: string;
  editedMaterial?: string;
  editedCleanliness?: CleanlinessState;
}

export interface VisionInspection {
  id: string;
  reportId?: string;
  lotId?: string;
  mode: 'fast' | 'deep_3_stage';
  provider: 'gemini' | 'demo_simulated';
  isSimulated: boolean;
  consentAccepted: boolean;
  imageDataUrl?: string;
  imageQuality: 'adecuada' | 'parcial' | 'insuficiente';
  suggestedMaterial: string;
  suggestedColor: string;
  suggestedPresentation: string;
  suggestedCleanliness: CleanlinessState;
  estimatedWeightRangeKg: { min: number; max: number };
  chemicallyConfirmedPET: false;
  requiresSpecializedReview: boolean;
  canAutoApprove: boolean;
  recommendedAction:
    | 'disponible_recuperacion'
    | 'requiere_limpieza_previa'
    | 'revision_especializada_riesgo'
    | 'solicitar_nueva_foto';
  stage1SceneSummary: string;
  stage2CropsSummary: string;
  stage3CriticalReview: string;
  findings: VisionBoundingBox[];
  riskFlags: string[];
  limitations: string[];
  promptInjectionDetected: boolean;
  humanReview?: VisionHumanReview;
  createdAt: string;
}

export type MapEntityKind = 'report' | 'opportunity' | 'buyer' | 'collection';

export interface MapMarkerItem {
  id: string;
  entityKind: MapEntityKind;
  title: string;
  shortLabel: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  coords: Coordinates;
  status: MapPointStatus;
  subtitle: string;
  weightKg?: number;
  pricePerKgCop?: number;
  description: string;
  aiSummary?: string;
  aiRecommendation?: string;
  aiSimulated?: boolean;
  linkedBuyerId?: string;
  sourceId: string;
  isDemo: boolean;
}

export interface ZoneActivitySummary {
  zoneId: string;
  activeDemandCount: number;
  activeDemandTargetKg: number;
  openOpportunitiesCount: number;
  bestPricePerKgCop: number;
  reportsCount: number;
  lotsCount: number;
  declaredRecoveredKg: number;
  verifiedRecoveredKg: number;
}
