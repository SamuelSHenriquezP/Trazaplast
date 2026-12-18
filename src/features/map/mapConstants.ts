import {
  BadgeCheck,
  CircleAlert,
  CircleDashed,
  Recycle,
  Truck,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type {
  Coordinates,
  MapEntityKind,
  MapMarkerItem,
  MapPointStatus,
  ZoneCategory,
} from '@/types/domain';
import { prefersReducedMotion } from '@/lib/motion';

export { prefersReducedMotion };

/** Paleta cartográfica costera realista de Cartagena (Mar Caribe turquesa, playas de arena dorada, Centro Histórico cálido y torres costeras). */
export const MAP_COLORS = {
  sea: '#19627a',
  seaDeep: '#0e3f54',
  reefOuter: '#1c7288',
  reefMid: '#379fb2',
  coastShelf: '#379fb2',
  coastFoam: '#dcf7f5',
  beach: '#e3cea6',
  beachWet: '#bda074',
  beachEdge: '#cbb387',
  land: '#2c4649',
  landOutline: '#5d9896',
  park: '#3d7455',
  parkOutline: '#2a563e',
  roadFill: '#95a7a1',
  roadCasing: '#667a7b',
  roadDarkCasing: '#203537',
  roadLocal: '#4c6567',
  buildingShadow: '#091f28',
  buildingColonial: '#c9a98e',
  buildingLow: '#d2c2ae',
  buildingLight: '#d5dbd5',
  buildingMid: '#d9e3e1',
  buildingTall: '#e4eeed',
  buildingDark: '#f0f7f7',
  buildingOutline: '#354d55',
  labelInk: '#eef7f6',
  labelWater: '#b4dde6',
} as const;

/** Marcadores con alto contraste sobre la cartografía ReLoop (#0c2c3d / #263f43). */
export const MARKER_COLORS = {
  report: '#E58A56', // Naranja coral — reportes / misiones pendientes
  recovery: '#68F2A3', // Verde menta — recuperado / aprovechamiento confirmado
  delivery: '#B9CEC3', // Verde salvia — gestores / entregado
  buyer: '#63DBF6', // Azul oceánico luminoso — compradores
  pending: '#E8E5DB', // Arena — pendiente de validación
} as const;

export function markerSymbol(
  item: Pick<MapMarkerItem, 'entityKind' | 'status'> &
    Partial<Pick<MapMarkerItem, 'sectorId' | 'subtitle'>>,
): string {
  if (item.entityKind === 'collection') return '⌂';
  if (item.sectorId === 'chain') return '•';
  if (item.entityKind === 'buyer') return '◆';
  if (
    item.status === 'entregado' ||
    item.status === 'en_recuperacion' ||
    item.status === 'aprovechamiento_confirmado'
  ) {
    return '✓';
  }
  return '!';
}

export function markerShortStatus(
  item: Pick<MapMarkerItem, 'entityKind' | 'status'> &
    Partial<Pick<MapMarkerItem, 'sectorId' | 'subtitle'>>,
): string {
  if (item.entityKind === 'collection') return item.subtitle ?? 'Acopio';
  if (item.sectorId === 'chain') return item.subtitle?.split(' · ').at(-1) || 'Registrado';
  if (item.entityKind === 'buyer') return 'Comprador';
  switch (item.status) {
    case 'aprovechamiento_confirmado':
      return 'Confirmado';
    case 'entregado':
      return 'Entregado';
    case 'en_recuperacion':
      return 'Recuperado';
    case 'urgente_riesgo':
      return 'Urgente';
    case 'pendiente_validacion':
      return 'Por validar';
    default:
      return 'Pendiente';
  }
}

export interface MarkerVisual {
  fill: string;
  stroke: string;
  /** El trazo discontinuo indica dato no validado. */
  dashed: boolean;
}

/** Aspecto de un marcador según su tipo y estado (color + texto, nunca solo color). */
export function markerVisual(item: Pick<MapMarkerItem, 'entityKind' | 'status'>): MarkerVisual {
  if (item.entityKind === 'collection') {
    return { fill: '#90e2b3', stroke: '#14322f', dashed: item.status === 'pendiente_validacion' };
  }
  if (item.entityKind === 'buyer') {
    return { fill: MARKER_COLORS.buyer, stroke: '#FFFFFF', dashed: false };
  }
  switch (item.status) {
    case 'entregado':
      return { fill: MARKER_COLORS.delivery, stroke: '#FFFFFF', dashed: false };
    case 'en_recuperacion':
    case 'aprovechamiento_confirmado':
      return { fill: MARKER_COLORS.recovery, stroke: '#FFFFFF', dashed: false };
    case 'pendiente_validacion':
      return { fill: MARKER_COLORS.pending, stroke: '#64736F', dashed: true };
    default:
      return { fill: MARKER_COLORS.report, stroke: '#FFFFFF', dashed: false };
  }
}

/** Una oportunidad abierta lleva anillo pulsante. */
export function isActiveOpportunity(item: Pick<MapMarkerItem, 'entityKind' | 'status'>): boolean {
  return (
    item.entityKind === 'opportunity' &&
    (item.status === 'pendiente' || item.status === 'urgente_riesgo')
  );
}

/**
 * Una ruta es REAL solo si el material ya fue entregado/aprovechado y el registro no es demo.
 * En cualquier otro caso es ILUSTRATIVA (trazo discontinuo).
 */
export function isRealRoute(item: Pick<MapMarkerItem, 'status' | 'isDemo'>): boolean {
  return (
    !item.isDemo && (item.status === 'entregado' || item.status === 'aprovechamiento_confirmado')
  );
}

export const MAP_STATUS_META: Record<
  MapPointStatus,
  { label: string; color: string; icon: LucideIcon }
> = {
  urgente_riesgo: { label: 'Urgente / riesgo', color: MARKER_COLORS.report, icon: TriangleAlert },
  pendiente: { label: 'Pendiente de atención', color: MARKER_COLORS.report, icon: CircleAlert },
  en_recuperacion: { label: 'En recuperación', color: MARKER_COLORS.recovery, icon: Recycle },
  entregado: { label: 'Material entregado', color: MARKER_COLORS.delivery, icon: Truck },
  aprovechamiento_confirmado: {
    label: 'Aprovechamiento confirmado',
    color: MARKER_COLORS.recovery,
    icon: BadgeCheck,
  },
  pendiente_validacion: {
    label: 'Pendiente de validación',
    color: MARKER_COLORS.pending,
    icon: CircleDashed,
  },
};

/** Etiqueta de entidad para leyendas y paneles. */
export const ENTITY_KIND_LABEL: Record<MapEntityKind, string> = {
  report: 'Reporte',
  opportunity: 'Oportunidad',
  buyer: 'Comprador',
  collection: 'Centro de acopio',
};

export const LEGEND_ITEMS: Array<{
  key: string;
  label: string;
  color: string;
  stroke?: string;
  kind: 'dot' | 'pulse' | 'route-dashed' | 'route-solid';
}> = [
  { key: 'report', label: 'Reportes', color: MARKER_COLORS.report, kind: 'dot' },
  { key: 'collection', label: 'Centros de acopio', color: '#90e2b3', kind: 'dot' },
  { key: 'recovery', label: 'Recuperaciones', color: MARKER_COLORS.recovery, kind: 'dot' },
  { key: 'delivery', label: 'Gestores y entrega', color: MARKER_COLORS.delivery, kind: 'dot' },
  { key: 'buyer', label: 'Compradores', color: MARKER_COLORS.buyer, kind: 'dot' },
  { key: 'pulse', label: 'Oportunidad activa', color: MARKER_COLORS.report, kind: 'pulse' },
  { key: 'route-i', label: 'Ruta ilustrativa', color: MARKER_COLORS.buyer, kind: 'route-dashed' },
  { key: 'route-r', label: 'Ruta real', color: MARKER_COLORS.recovery, kind: 'route-solid' },
];

export const ZONE_CATEGORY_META: Record<
  ZoneCategory,
  { label: string; color: string; description: string }
> = {
  playa: {
    label: 'Playas',
    color: '#C9B58C',
    description: 'Bocagrande, El Laguito y Castillogrande',
  },
  canal: {
    label: 'Canales',
    color: '#63DBF6',
    description: 'Canales pluviales y cuerpos de agua internos',
  },
  zona_turistica: {
    label: 'Zonas turísticas',
    color: '#68F2A3',
    description: 'Centro Histórico, Getsemaní y corredor turístico',
  },
};

/** Vista general de Cartagena (mapa operativo). */
export const OVERVIEW_CAMERA = {
  center: [-75.5495, 10.4085] as [number, number],
  zoom: 13.7,
  pitch: 52,
  bearing: -20,
};

/** Toma aérea panorámica para la Landing (llena el encuadre sin mar vacío). */
export const LANDING_CAMERA = {
  center: [-75.5525, 10.4092] as [number, number],
  zoom: 14.2,
  pitch: 58,
  bearing: -24,
};

export type StageViewId = 'landing' | 'overview';

export interface StagePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const ZERO_PADDING: StagePadding = { top: 0, right: 0, bottom: 0, left: 0 };

export function paddingEquals(a: StagePadding, b: StagePadding): boolean {
  return (
    Math.abs(a.top - b.top) < 1 &&
    Math.abs(a.right - b.right) < 1 &&
    Math.abs(a.bottom - b.bottom) < 1 &&
    Math.abs(a.left - b.left) < 1
  );
}

/** Nivel de interacción directa con el mapa según la pantalla. */
export type StageInteraction = 'full' | 'drag' | 'none';

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    // Algunos navegadores aceptan WebGL por software incluso con la opción anterior.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const software = info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
      String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)),
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !software;
  } catch {
    return false;
  }
}

/** Formatea coordenadas legibles para confirmación visual en el mapa operativo. */
export function formatCoordsLabel(coords: Coordinates): string {
  const latDir = coords.lat >= 0 ? 'N' : 'S';
  const lonDir = coords.lon >= 0 ? 'E' : 'W';
  return `${Math.abs(coords.lat).toFixed(5)}° ${latDir}, ${Math.abs(coords.lon).toFixed(5)}° ${lonDir}`;
}

/**
 * Reconoce coordenadas escritas o pegadas por el usuario:
 * - "10.406583, -75.553918" (lat, lon)
 * - "-75.553918, 10.406583" (lon, lat)
 * - "10.40658° N, 75.55392° W"
 */
export function parseCoordinatesInput(raw: string): Coordinates | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const matches = cleaned.match(/[-+]?\d+(?:\.\d+)?/g);
  if (!matches || matches.length !== 2) return null;

  const a = Number(matches[0]);
  const b = Number(matches[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  const hasWest = /[wWoO]/.test(cleaned);
  const hasSouth = /[sS]/.test(cleaned);

  // Detectar orden lat/lon vs lon/lat (Cartagena: lat ~ 10.x, lon ~ -75.x)
  let lat: number;
  let lon: number;
  if (Math.abs(a) <= 20 && Math.abs(b) >= 60 && Math.abs(b) <= 90) {
    lat = hasSouth ? -Math.abs(a) : a;
    lon = hasWest || b > 0 ? -Math.abs(b) : b;
  } else if (Math.abs(b) <= 20 && Math.abs(a) >= 60 && Math.abs(a) <= 90) {
    lon = hasWest || a > 0 ? -Math.abs(a) : a;
    lat = hasSouth ? -Math.abs(b) : b;
  } else if (Math.abs(a) <= 90 && Math.abs(b) <= 180) {
    lat = hasSouth ? -Math.abs(a) : a;
    lon = hasWest ? -Math.abs(b) : b;
  } else {
    return null;
  }

  return {
    lat: Math.round(lat * 1e6) / 1e6,
    lon: Math.round(lon * 1e6) / 1e6,
  };
}

/** Curva Bézier cuadrática entre dos puntos lon/lat con control desplazado en perpendicular. */
export function bezierArc(
  from: [number, number],
  to: [number, number],
  segments = 48,
  bend = 0.22,
): Array<[number, number]> {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const dx = x1 - x0;
  const dy = y1 - y0;
  // Perpendicular (en grados; suficiente a escala de ciudad)
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    points.push([
      u * u * x0 + 2 * u * t * cx + t * t * x1,
      u * u * y0 + 2 * u * t * cy + t * t * y1,
    ]);
  }
  return points;
}
