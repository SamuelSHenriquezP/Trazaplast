import { formatCop } from '@/lib/formatters';
import type {
  BuyerRequest,
  CitizenReport,
  MapMarkerItem,
  MapPointStatus,
  RecoveryOperation,
  ZoneCategory,
} from '@/types/domain';
import { MAP_STATUS_META } from './mapConstants';

export interface MarkerLayers {
  fuente: boolean;
  jornada: boolean;
  organizacion: boolean;
  eca: boolean;
  lote: boolean;
  requisito: boolean;
  reports: boolean;
  opportunities: boolean;
  buyers: boolean;
  links: boolean;
}

export const DEFAULT_LAYERS: MarkerLayers = {
  fuente: true,
  jornada: true,
  organizacion: true,
  eca: true,
  lote: true,
  requisito: true,
  reports: true,
  opportunities: true,
  buyers: true,
  links: true,
};

export function opportunityStatusToMapStatus(status: string): MapPointStatus {
  if (status === 'completada') return 'aprovechamiento_confirmado';
  if (status === 'en_proceso' || status === 'asignada') return 'en_recuperacion';
  if (status === 'requiere_revision') return 'pendiente_validacion';
  return 'pendiente';
}

interface BuildMarkersInput {
  opportunities: RecoveryOperation[];
  reports: CitizenReport[];
  buyerRequests: BuyerRequest[];
  layers: MarkerLayers;
  activeCategory: ZoneCategory | 'all';
}

/** Construye los marcadores del escenario a partir del repositorio (sin datos inventados). */
export function buildMapMarkers({
  opportunities,
  reports,
  buyerRequests,
  layers,
  activeCategory,
}: BuildMarkersInput): MapMarkerItem[] {
  const items: MapMarkerItem[] = [];

  if (layers.opportunities) {
    for (const op of opportunities) {
      items.push({
        id: op.id,
        entityKind: 'opportunity',
        title: op.title,
        shortLabel: op.code,
        sectorId: op.sectorId,
        zoneCategory: op.zoneCategory,
        coords: op.coords,
        status: opportunityStatusToMapStatus(op.status),
        subtitle:
          op.status === 'completada'
            ? `Recuperada · ${op.estimatedKg} kg`
            : `${op.estimatedKg} kg · ${formatCop(op.pricePerKgCop)}/kg`,
        weightKg: op.estimatedKg,
        pricePerKgCop: op.pricePerKgCop,
        description: op.observations,
        linkedBuyerId: op.buyerRequestId,
        sourceId: op.id,
        isDemo: op.isDemo,
      });
    }
  }

  if (layers.reports) {
    for (const rep of reports) {
      items.push({
        id: rep.id,
        entityKind: 'report',
        title: rep.title,
        shortLabel: rep.title.length > 22 ? `${rep.title.slice(0, 22)}…` : rep.title,
        sectorId: rep.sectorId,
        zoneCategory: rep.zoneCategory,
        coords: rep.coords,
        status: rep.mapStatus,
        subtitle: MAP_STATUS_META[rep.mapStatus].label,
        description: rep.description,
        aiSummary: rep.aiSummary,
        aiRecommendation: rep.aiRecommendation,
        aiSimulated: rep.aiSimulated,
        sourceId: rep.id,
        isDemo: rep.isDemo,
      });
    }
  }

  if (layers.buyers) {
    for (const req of buyerRequests) {
      items.push({
        id: req.id,
        entityKind: 'buyer',
        title: req.buyerName,
        shortLabel: 'Comprador',
        sectorId: req.deliveryPoint.sectorId,
        zoneCategory: req.deliveryPoint.zoneCategory,
        coords: req.deliveryPoint.coords,
        status: 'entregado',
        subtitle: `${req.targetQuantityKg} kg · ${formatCop(req.pricePerKgCop)}/kg`,
        weightKg: req.targetQuantityKg,
        pricePerKgCop: req.pricePerKgCop,
        description: `${req.materialLabel} (${req.frequency}). Entrega: ${req.deliveryPoint.name}. ${req.deliveryPoint.schedule}.`,
        sourceId: req.id,
        isDemo: req.isDemo,
      });
    }
  }

  if (activeCategory === 'all') return items;
  return items.filter(
    (item) => item.zoneCategory === activeCategory || item.entityKind === 'buyer',
  );
}
