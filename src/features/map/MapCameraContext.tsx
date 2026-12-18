import { useChain } from '@/chain/context';
import { CHAMBACU, last, net, today, titles } from '@/chain/model';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { useToast } from '@/components/ToastProvider';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { findNearestZone } from '@/lib/geoProjection';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { Coordinates, MapMarkerItem, TerritorialZone, ZoneCategory } from '@/types/domain';
import {
  ZERO_PADDING,
  detectWebGLSupport,
  paddingEquals,
  type StageInteraction,
  type StagePadding,
  type StageViewId,
} from './mapConstants';
import type { CameraPose, MapCameraController } from './mapController';
import { buildMapMarkers, DEFAULT_LAYERS, type MarkerLayers } from './markers';
import { useCartagenaGeoData, type OsmAttribution } from './useCartagenaGeoData';

export type StageMode = 'landing' | 'map' | 'dashboard' | 'veiled';

export interface StageConfig {
  mode: StageMode;
  padding: StagePadding;
  interaction: StageInteraction;
  drift: boolean;
}

interface MapCameraContextValue {
  controllerRef: MutableRefObject<MapCameraController | null>;
  engine: 'maplibre' | 'canvas';
  webglAvailable: boolean;
  setEngine: (engine: 'maplibre' | 'canvas') => void;
  handleWebGLFailed: () => void;
  is3D: boolean;
  setIs3D: (is3D: boolean) => void;
  ready: boolean;
  markReady: () => void;
  markUnloaded: () => void;

  // Datos y filtros territoriales compartidos entre Landing, Dashboard y Mapa
  zones: TerritorialZone[];
  attribution: OsmAttribution;
  geoLoading: boolean;
  activeCategory: ZoneCategory | 'all';
  setActiveCategory: (category: ZoneCategory | 'all') => void;
  layers: MarkerLayers;
  toggleLayer: (key: keyof MarkerLayers) => void;
  markers: MapMarkerItem[];

  // Selección y marcado exacto
  selectedZoneId: string;
  selectedZone: TerritorialZone | null;
  selectZone: (zone: TerritorialZone, options?: { focus?: boolean }) => void;
  selectZoneById: (zoneId: string) => void;
  selectedMarkerId: string | null;
  selectedMarker: MapMarkerItem | null;
  selectMarker: (marker: MapMarkerItem | null) => void;
  selectMarkerById: (markerId: string | null, sectorId?: string) => void;
  pickMode: boolean;
  setPickMode: (next: boolean) => void;
  draftCoords: Coordinates | null;
  setDraftCoords: (coords: Coordinates | null) => void;
  pickCoords: (coords: Coordinates) => void;

  // Orquestación espacial del escenario persistente
  stageMode: StageMode;
  applyStage: (config: StageConfig, opts?: { fly?: boolean; immediate?: boolean }) => void;
  flyToOverview: () => void;
  flyToCoords: (coords: Coordinates, zoom?: number) => void;
  flyToPose: (pose: CameraPose, opts?: { duration?: number }) => void;
  orbitCoords: (coords: Coordinates) => void;
  rotateLeft: () => void;
  rotateRight: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  toggle3D: () => void;
}

const MapCameraContext = createContext<MapCameraContextValue | null>(null);

export function MapCameraProvider({ children }: { children: ReactNode }) {
  const { buyerRequests, reports, opportunities } = useDemoRepository();
  const { zones, attribution, loading: geoLoading } = useCartagenaGeoData();
  const { notify } = useToast();

  const controllerRef = useRef<MapCameraController | null>(null);
  const lastExplicitFlyAtRef = useRef<number>(0);
  const lastStageRef = useRef<StageConfig>({
    mode: 'landing',
    padding: ZERO_PADDING,
    interaction: 'none',
    drift: false,
  });
  const pendingStageRef = useRef<{
    config: StageConfig;
    opts?: { fly?: boolean; immediate?: boolean };
  } | null>(null);

  const isMobile = useIsMobile();
  const webglAvailable = useMemo(() => !isMobile && detectWebGLSupport(), [isMobile]);
  const [preferredEngine, setEngineState] = useState<'maplibre' | 'canvas'>('maplibre');
  const engine = webglAvailable ? preferredEngine : 'canvas';
  const [is3D, setIs3D] = useState(true);
  const stageKey = isMobile ? 'mobile' : engine;
  const [loadedStage, setLoadedStage] = useState<string | null>(null);
  const ready = loadedStage === stageKey;
  const markUnloaded = useCallback(() => setLoadedStage(null), []);

  const [activeCategory, setActiveCategory] = useState<ZoneCategory | 'all'>('all');
  const [layers, setLayers] = useState<MarkerLayers>(DEFAULT_LAYERS);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('bocagrande');
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [pickMode, setPickModeState] = useState(false);
  const [draftCoords, setDraftCoords] = useState<Coordinates | null>(null);
  const [stageMode, setStageMode] = useState<StageMode>('landing');

  const { rows, demo, alerts } = useChain();
  const collectionMarkers = useMemo<MapMarkerItem[]>(() => {
    const centers = rows.filter((row) => row.kind === 'acopio');
    const pins: MapMarkerItem[] = centers.map((center) => ({
      id: center.id, sourceId: center.id, entityKind: 'collection', title: center.data.name ?? 'Centro de acopio',
      shortLabel: center.data.zone ?? 'Acopio',
      sectorId: findNearestZone(Number(center.data.lng), Number(center.data.lat), zones)?.id ?? '',
      zoneCategory: 'zona_turistica',
      coords: { lat: Number(center.data.lat), lon: Number(center.data.lng) },
      status: demo ? 'pendiente_validacion' : 'entregado',
      subtitle: demo ? 'Punto de referencia · Demo' : 'Centro de acopio', description: center.data.zone ?? '',
      isDemo: demo,
    }));
    if (demo && !centers.some((item) => /chambac/i.test(item.data.zone + ' ' + item.data.name))) pins.push({
      id: 'chambacu-referencia', sourceId: 'chambacu-referencia', entityKind: 'collection',
      title: 'Chambacú · punto de referencia', shortLabel: 'Chambacú', sectorId: 'chambacu',
      zoneCategory: 'zona_turistica', coords: CHAMBACU, status: 'pendiente_validacion',
      subtitle: 'Ubicación de referencia', description: 'El centro de acopio aún no tiene una dirección de entrega confirmada.',
      isDemo: demo,
    });
    if (layers.reports) for (const alert of alerts ?? []) {
      if (reports.some((report) => report.id === alert.id)) continue;
      const zone = findNearestZone(alert.coords.lon, alert.coords.lat, zones);
      pins.push({
        id: 'alerta-' + alert.id, sourceId: alert.id, entityKind: 'report',
        title: alert.material, shortLabel: 'Alerta de plástico', sectorId: zone?.id ?? '',
        zoneCategory: zone?.zoneCategory ?? 'zona_turistica', coords: alert.coords,
        status: alert.risk ? 'urgente_riesgo' : 'pendiente', subtitle: 'Ubicación aproximada',
        description: 'Punto reportado pendiente de revisión.', isDemo: alert.demo,
      });
    }
    return pins;
  }, [rows, alerts, demo, layers.reports, reports, zones]);
  const operational = useMemo(() => {
    const list: MapMarkerItem[] = [];
    for (const e of rows) {
      const d = e.data;
      if (
        !d.lat ||
        !d.lng ||
        !['fuente', 'jornada', 'organizacion', 'lote', 'requisito'].includes(e.kind)
      )
        continue;
      if (
        (e.kind === 'lote' && (last(rows, e.id, 'acuerdo') || d.until! < today())) ||
        (e.kind === 'requisito' && d.until! < today())
      )
        continue;
      const area = d.type || d.origin;
      const zoneCategory =
        area === 'Playa' ? 'playa' : area === 'Caño' ? 'canal' : 'zona_turistica';
      if (activeCategory !== 'all' && activeCategory !== zoneCategory) continue;
      const event = last(
        rows.filter((x) => !['lote', 'costo', 'pago', 'factura'].includes(x.kind)),
        e.id,
      );
      const info =
        event?.data.available ||
        event?.data.decision ||
        titles[event?.kind || ''] ||
        (e.kind === 'lote' ? 'Disponible' : 'Registrado');
      for (const key of d.eca ? [e.kind, 'eca'] : [e.kind]) {
        if (!layers[key as keyof MarkerLayers]) continue;
        const title = key === 'eca' ? d.eca! : d.name || d.material + ' · ' + net(d) + ' kg';
        const category = key === 'eca' ? 'ECA' : titles[key]!;
        list.push({
          id: key + '-' + e.id,
          sourceId: e.id,
          entityKind: e.kind === 'requisito' ? 'buyer' : 'opportunity',
          title,
          shortLabel: category,
          sectorId: 'chain',
          coords: { lat: Number(d.lat), lon: Number(d.lng) },
          zoneCategory,
          status: event ? 'en_recuperacion' : 'pendiente_validacion',
          subtitle: category + ' · ' + info,
          description: [category, title, d.zone, d.material, info].filter(Boolean).join(' · '),
          isDemo: demo,
        });
      }
    }
    return list;
  }, [rows, layers, demo, activeCategory]);
  const markers = useMemo(
    () =>
      buildMapMarkers({
        opportunities,
        reports,
        buyerRequests,
        layers,
        activeCategory,
      }).concat(operational, collectionMarkers),
    [opportunities, reports, buyerRequests, layers, activeCategory, operational, collectionMarkers],
  );

  const selectedMarker = useMemo(
    () => markers.find((m) => m.id === selectedMarkerId) ?? null,
    [markers, selectedMarkerId],
  );

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) ?? zones[0] ?? null,
    [zones, selectedZoneId],
  );

  const executeStage = useCallback(
    (config: StageConfig, opts?: { fly?: boolean; immediate?: boolean }) => {
      const ctrl = controllerRef.current;
      const prev = lastStageRef.current;
      // La vista actual sustituye cualquier petición previa a la carga del mapa.
      if (ctrl) pendingStageRef.current = null;

      // Deduplicar llamadas idénticas (evita interrupciones en React StrictMode o re-renders)
      if (
        ctrl &&
        !opts?.fly &&
        !opts?.immediate &&
        prev.mode === config.mode &&
        prev.interaction === config.interaction &&
        prev.drift === config.drift &&
        paddingEquals(prev.padding, config.padding)
      ) {
        return;
      }

      lastStageRef.current = config;
      setStageMode(config.mode);

      if (!ctrl) {
        pendingStageRef.current = { config, opts };
        return;
      }

      ctrl.setInteraction(config.interaction);

      if (config.mode === 'veiled') {
        ctrl.setDrift(false);
        ctrl.veilIn();
        return;
      }

      if (prev.mode === 'veiled') {
        const hadRecentExplicitFly = Date.now() - lastExplicitFlyAtRef.current < 900;
        ctrl.setPadding(config.padding, { immediate: !hadRecentExplicitFly });
        if (!hadRecentExplicitFly) {
          ctrl.veilOut();
        }
        ctrl.setDrift(config.drift);
        return;
      }

      const viewId: StageViewId = config.mode === 'landing' ? 'landing' : 'overview';
      const isLandingTransition =
        (prev.mode === 'landing' && config.mode !== 'landing') ||
        (prev.mode !== 'landing' && config.mode === 'landing');
      const shouldFly = opts?.fly ?? isLandingTransition;

      // Una sola llamada atómica de cámara: nunca se pisan setPadding y applyView
      if (isLandingTransition || opts?.immediate || opts?.fly) {
        ctrl.setDrift(config.drift);
        ctrl.applyView(viewId, {
          fly: shouldFly,
          immediate: opts?.immediate,
          padding: config.padding,
        });
      } else {
        ctrl.setDrift(config.drift);
        ctrl.setPadding(config.padding, { immediate: opts?.immediate });
      }
    },
    [],
  );

  const queuedFocus = useRef<((controller: MapCameraController) => void) | null>(null);
  const focus = useCallback(
    (move: (controller: MapCameraController) => void) => {
      lastExplicitFlyAtRef.current = Date.now();
      if (controllerRef.current && ready) move(controllerRef.current);
      else queuedFocus.current = move;
    },
    [ready],
  );

  const markReady = useCallback(() => {
    setLoadedStage(stageKey);
    const pending = pendingStageRef.current;
    if (pending) {
      pendingStageRef.current = null;
      executeStage(pending.config, { ...pending.opts, immediate: true });
    } else {
      executeStage(lastStageRef.current, { immediate: true });
    }
    if (controllerRef.current && queuedFocus.current) {
      queuedFocus.current(controllerRef.current);
      queuedFocus.current = null;
    }
  }, [executeStage, stageKey]);

  const setEngine = useCallback((next: 'maplibre' | 'canvas') => {
    setEngineState(next);
  }, []);

  const handleWebGLFailed = useCallback(() => {
    setEngineState('canvas');
    notify({
      tone: 'warning',
      title: 'Vista ligera del mapa activada',
    });
  }, [notify]);

  const toggleLayer = useCallback((key: keyof MarkerLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const selectZone = useCallback(
    (zone: TerritorialZone, options?: { focus?: boolean }) => {
      setSelectedZoneId(zone.id);
      if (options?.focus !== false) focus((ctrl) => ctrl.flyToZone(zone));
    },
    [focus],
  );

  const selectZoneById = useCallback(
    (zoneId: string) => {
      setSelectedZoneId(zoneId);
      const found = zones.find((z) => z.id === zoneId);
      if (found) {
        focus((ctrl) => ctrl.flyToZone(found));
      }
    },
    [zones, focus],
  );

  const selectMarker = useCallback(
    (marker: MapMarkerItem | null) => {
      if (!marker) {
        setSelectedMarkerId(null);
        return;
      }
      setDraftCoords(null);
      setPickModeState(false);
      setSelectedMarkerId(marker.id);
      setSelectedZoneId(marker.sectorId);
      focus((ctrl) => ctrl.flyToMarker(marker));
    },
    [focus],
  );

  const selectMarkerById = useCallback((markerId: string | null, sectorId?: string) => {
    setSelectedMarkerId(markerId);
    if (sectorId) setSelectedZoneId(sectorId);
  }, []);

  const setPickMode = useCallback((next: boolean) => {
    setPickModeState(next);
    if (!next) setDraftCoords(null);
  }, []);

  const pickCoords = useCallback(
    (coords: Coordinates) => {
      setDraftCoords(coords);
      const nearest = findNearestZone(coords.lon, coords.lat, zones);
      if (nearest) setSelectedZoneId(nearest.id);
      controllerRef.current?.flyToCoords(coords, 17.0);
    },
    [zones],
  );

  const flyToOverview = useCallback(() => controllerRef.current?.flyToOverview(), []);
  const flyToCoords = useCallback(
    (coords: Coordinates, zoom?: number) => focus((ctrl) => ctrl.flyToCoords(coords, zoom)),
    [focus],
  );
  const flyToPose = useCallback(
    (pose: CameraPose, opts?: { duration?: number }) =>
      controllerRef.current?.flyToPose(pose, opts),
    [],
  );
  const orbitCoords = useCallback(
    (coords: Coordinates) => controllerRef.current?.orbitCoords(coords),
    [],
  );
  const rotateLeft = useCallback(() => controllerRef.current?.rotateLeft(), []);
  const rotateRight = useCallback(() => controllerRef.current?.rotateRight(), []);
  const zoomIn = useCallback(() => controllerRef.current?.zoomIn(), []);
  const zoomOut = useCallback(() => controllerRef.current?.zoomOut(), []);
  const toggle3D = useCallback(() => controllerRef.current?.toggle3D(), []);

  const value = useMemo<MapCameraContextValue>(
    () => ({
      controllerRef,
      engine,
      webglAvailable,
      setEngine,
      handleWebGLFailed,
      is3D,
      setIs3D,
      ready,
      markReady,
      markUnloaded,
      zones,
      attribution,
      geoLoading,
      activeCategory,
      setActiveCategory,
      layers,
      toggleLayer,
      markers,
      selectedZoneId,
      selectedZone,
      selectZone,
      selectZoneById,
      selectedMarkerId,
      selectedMarker,
      selectMarker,
      selectMarkerById,
      pickMode,
      setPickMode,
      draftCoords,
      setDraftCoords,
      pickCoords,
      stageMode,
      applyStage: executeStage,
      flyToOverview,
      flyToCoords,
      flyToPose,
      orbitCoords,
      rotateLeft,
      rotateRight,
      zoomIn,
      zoomOut,
      toggle3D,
    }),
    [
      engine,
      webglAvailable,
      setEngine,
      handleWebGLFailed,
      is3D,
      ready,
      markReady,
      markUnloaded,
      zones,
      attribution,
      geoLoading,
      activeCategory,
      layers,
      toggleLayer,
      markers,
      selectedZoneId,
      selectedZone,
      selectZone,
      selectZoneById,
      selectedMarkerId,
      selectedMarker,
      selectMarker,
      selectMarkerById,
      pickMode,
      setPickMode,
      draftCoords,
      pickCoords,
      stageMode,
      executeStage,
      flyToOverview,
      flyToCoords,
      flyToPose,
      orbitCoords,
      rotateLeft,
      rotateRight,
      zoomIn,
      zoomOut,
      toggle3D,
    ],
  );

  return <MapCameraContext.Provider value={value}>{children}</MapCameraContext.Provider>;
}

export function useMapCamera(): MapCameraContextValue {
  const ctx = useContext(MapCameraContext);
  if (!ctx) throw new Error('useMapCamera debe usarse dentro de MapCameraProvider');
  return ctx;
}
