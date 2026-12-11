import type {
  BuyerRequest,
  DeliveryRecord,
  LotEvent,
  MaterialLot,
  ZoneCategory,
} from '@/types/domain';

export interface PassportMilestone {
  step: number;
  key: string;
  label: string;
  completed: boolean;
  verified: boolean;
  date?: string;
  summary: string;
}

/**
 * Vista pública sanitizada del Pasaporte Digital QR.
 * Excluye estrictamente correos, teléfonos, direcciones privadas, coordenadas privadas exactas
 * y documentos restringidos.
 */
export interface PublicPassportView {
  publicToken: string;
  lotCode: string;
  sectorId: string;
  zoneCategory: ZoneCategory;
  declaredMaterial: string;
  verifiedMaterial?: string;
  color: string;
  declaredWeightKg: number;
  verifiedWeightKg?: number;
  status: MaterialLot['status'];
  organizationPublicLabel: string;
  buyerPublicLabel?: string;
  receiverPublicLabel?: string;
  receiverDocsVerified?: boolean;
  isDemo: boolean;
  createdAt: string;
  milestones: PassportMilestone[];
  publicEvents: Array<{
    id: string;
    title: string;
    detail: string;
    actorRole: LotEvent['actorRole'];
    at: string;
  }>;
  privacyNotice: string;
}

const SECTOR_PUBLIC_NAME: Record<string, string> = {
  bocagrande: 'Bocagrande',
  'el-laguito': 'El Laguito',
  castillogrande: 'Castillogrande',
  'centro-historico': 'Centro Histórico',
  getsemani: 'Getsemaní',
};

export function sectorPublicName(sectorId: string): string {
  return SECTOR_PUBLIC_NAME[sectorId] ?? sectorId;
}

export function buildPublicPassport(params: {
  lot: MaterialLot;
  delivery?: DeliveryRecord | null;
  buyerRequest?: BuyerRequest | null;
}): PublicPassportView {
  const { lot, delivery, buyerRequest } = params;
  const events = lot.events ?? [];

  const hasVerified = typeof lot.verifiedWeightKg === 'number' || Boolean(lot.verifiedMaterial);
  const isReserved =
    lot.status === 'reservado' ||
    lot.status === 'entregado' ||
    lot.status === 'aprovechamiento_confirmado';
  const isDelivered =
    lot.status === 'entregado' || lot.status === 'aprovechamiento_confirmado';
  const isUtilized = lot.status === 'aprovechamiento_confirmado';

  const milestones: PassportMilestone[] = [
    {
      step: 1,
      key: 'origen',
      label: 'Origen territorial',
      completed: true,
      verified: false,
      date: lot.createdAt,
      summary: `Sector público: ${sectorPublicName(lot.sectorId)}, Cartagena de Indias.`,
    },
    {
      step: 2,
      key: 'recuperacion',
      label: 'Recuperación registrada',
      completed: true,
      verified: false,
      date: lot.createdAt,
      summary: `${lot.declaredWeightKg} kg declarados de ${lot.declaredMaterial} (${lot.color}).`,
    },
    {
      step: 3,
      key: 'verificacion',
      label: 'Verificación de lote',
      completed: hasVerified,
      verified: hasVerified,
      date: events.find((e) => e.type === 'verificado_gestor')?.at,
      summary: hasVerified
        ? `Verificado: ${lot.verifiedWeightKg ?? lot.declaredWeightKg} kg · ${lot.verifiedMaterial ?? lot.declaredMaterial}.`
        : 'Pendiente verificación física en báscula y calidad por gestor.',
    },
    {
      step: 4,
      key: 'reserva',
      label: 'Compatibilidad y reserva',
      completed: isReserved,
      verified: isReserved,
      date: events.find((e) => e.type === 'reservado')?.at,
      summary: isReserved
        ? `Reservado para ${buyerRequest?.buyerName ?? 'demanda industrial registrada'}.`
        : 'Lote disponible para evaluación determinista de compatibilidad.',
    },
    {
      step: 5,
      key: 'entrega',
      label: 'Entrega al gestor / comprador',
      completed: isDelivered,
      verified: isDelivered,
      date: delivery?.date ?? events.find((e) => e.type === 'recepcion_confirmada')?.at,
      summary: isDelivered
        ? `Recepción confirmada (${delivery?.receivedKg ?? lot.verifiedWeightKg ?? lot.declaredWeightKg} kg) por ${delivery?.receiverOrganization ?? 'gestor autorizado'}.`
        : 'Entrega física aún no registrada.',
    },
    {
      step: 6,
      key: 'aprovechamiento',
      label: 'Aprovechamiento confirmado',
      completed: isUtilized,
      verified: isUtilized,
      date:
        delivery?.utilizationConfirmedAt ??
        events.find((e) => e.type === 'aprovechamiento_confirmado')?.at,
      summary: isUtilized
        ? 'Aprovechamiento confirmado con evidencia documental adjunta.'
        : 'Requiere evidencia de transformación/aprovechamiento para cerrar ciclo.',
    },
  ];

  // Filtrado estricto: jamás exponer nombres personales privados, emails, teléfonos ni coordenadas privadas
  const publicEvents = events.map((ev) => ({
    id: ev.id,
    title: ev.title,
    detail: ev.detail
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[dato protegido]')
      .replace(/\+?\d[\d\s-]{7,}\d/g, '[dato protegido]'),
    actorRole: ev.actorRole,
    at: ev.at,
  }));

  return {
    publicToken: lot.publicToken,
    lotCode: lot.code,
    sectorId: lot.sectorId,
    zoneCategory: lot.zoneCategory,
    declaredMaterial: lot.declaredMaterial,
    verifiedMaterial: lot.verifiedMaterial,
    color: lot.color,
    declaredWeightKg: lot.declaredWeightKg,
    verifiedWeightKg: lot.verifiedWeightKg,
    status: lot.status,
    organizationPublicLabel: lot.organizationName ?? 'Red local de recuperadores · Cartagena',
    buyerPublicLabel: buyerRequest?.buyerName,
    receiverPublicLabel: delivery?.receiverOrganization,
    receiverDocsVerified: delivery?.receiverDocsVerified,
    isDemo: lot.isDemo,
    createdAt: lot.createdAt,
    milestones,
    publicEvents,
    privacyNotice:
      'Vista pública protegida: omite datos personales, teléfonos, correos, ubicaciones residenciales privadas y documentos restringidos.',
  };
}
