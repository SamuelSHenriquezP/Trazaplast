import type {
  Coordinates,
  MapMarkerItem,
  TerritorialZone,
  ZoneCategory,
} from '@/types/domain';
import type { StageInteraction, StagePadding, StageViewId } from './mapConstants';

export interface CameraPose {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  padding?: StagePadding;
}

/** Contrato común de cámara para MapLibre 3D y el fallback Canvas 2D. */
export interface MapCameraController {
  // Controles de usuario (cápsula de cámara)
  rotateLeft: () => void;
  rotateRight: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  toggle3D: () => void;
  flyToOverview: () => void;
  flyToZone: (zone: TerritorialZone) => void;
  flyToMarker: (marker: MapMarkerItem) => void;
  fitCollection: (from: Coordinates, to: Coordinates) => void;
  flyToCoords: (coords: Coordinates, zoom?: number) => void;
  orbitCoords: (coords: Coordinates) => void;
  /** Vuelo cinematográfico a una pose libre (scrollytelling de recorrido por la ciudad). */
  flyToPose: (pose: CameraPose, opts?: { duration?: number }) => void;

  // Escenario espacial persistente
  /** Encuadra una vista nombrada en una sola animación atómica (incluye padding). */
  applyView: (
    view: StageViewId,
    opts?: { fly?: boolean; immediate?: boolean; padding?: StagePadding },
  ) => void;
  /** Reencuadra con padding animado (Cartagena a la izquierda, panel a la derecha, etc.). */
  setPadding: (padding: StagePadding, opts?: { immediate?: boolean }) => void;
  /** Deriva orbital lentísima (Landing). Se detiene con movimiento reducido. */
  setDrift: (enabled: boolean) => void;
  setInteraction: (level: StageInteraction) => void;
  /** Alejamiento de profundidad bajo el velo en vistas operativas sin mapa. */
  veilIn: () => void;
  veilOut: () => void;
  /** Offset normalizado del cursor (-1..1) para parallax sutil en la portada. */
  setPointerOffset: (nx: number, ny: number) => void;
}

/** Propiedades compartidas por ambos motores. */
export interface MapEngineProps {
  markers: MapMarkerItem[];
  selectedMarkerId: string | null;
  draftCoords: Coordinates | null;
  pickMode: boolean;
  showLinks: boolean;
  /** Muestra etiquetas de sectores y polígonos de zona (ocultos en la portada para limpieza visual). */
  showLabels: boolean;
  onSelectMarker: (marker: MapMarkerItem) => void;
  onPickCoords: (coords: Coordinates) => void;
  onModeChange: (is3D: boolean) => void;
  /** El motor terminó de cargar datos y acepta órdenes de cámara. */
  onReady: () => void;
}

export interface MapLibreEngineProps extends MapEngineProps {
  selectedZoneId: string | null;
  activeCategory: ZoneCategory | 'all';
  onSelectZoneId: (zoneId: string) => void;
  onWebGLFailed: () => void;
}
