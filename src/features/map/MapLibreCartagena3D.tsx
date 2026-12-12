import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  setWorkerUrl,
  type FilterSpecification,
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
  type StyleSpecification,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { toLocal, toLonLat } from '@/lib/geoProjection';
import { CAMERA_MOTION, DURATION, cameraMs } from '@/lib/motion';
import type { Coordinates, MapMarkerItem, TerritorialZone } from '@/types/domain';
import type { CameraPose, MapCameraController, MapLibreEngineProps } from './mapController';
import { collectionRoute } from './collectionRoute';
import {
  LANDING_CAMERA,
  MAP_COLORS,
  MAP_STATUS_META,
  MARKER_COLORS,
  OVERVIEW_CAMERA,
  ZERO_PADDING,
  ZONE_CATEGORY_META,
  bezierArc,
  formatCoordsLabel,
  isActiveOpportunity,
  isRealRoute,
  markerShortStatus,
  markerSymbol,
  markerVisual,
  paddingEquals,
  type StageInteraction,
  type StagePadding,
} from './mapConstants';

setWorkerUrl(maplibreWorkerUrl);

export type { MapCameraController } from './mapController';

type GeoJsonData = GeoJSONSourceSpecification['data'];

interface OfflineGeoDataBundle {
  land: GeoJsonData;
  parks: GeoJsonData;
  water: GeoJsonData;
  roads: GeoJsonData;
  buildings: GeoJsonData;
  zones: GeoJsonData;
}

const EMPTY: GeoJsonData = { type: 'FeatureCollection', features: [] };
const MIN_ZOOM = 11.2;
const MAX_ZOOM = 18.8;
/** Cursor de mira de alto contraste para pickMode (visible tanto sobre mar oscuro como sobre playas claras). */
const PICK_MODE_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Ccircle cx='14' cy='14' r='9' fill='none' stroke='%23ffffff' stroke-width='2.4'/%3E%3Ccircle cx='14' cy='14' r='9' fill='none' stroke='%2314322F' stroke-width='1'/%3E%3Cline x1='14' y1='2' x2='14' y2='8' stroke='%23ffffff' stroke-width='2.4' stroke-linecap='round'/%3E%3Cline x1='14' y1='20' x2='14' y2='26' stroke='%23ffffff' stroke-width='2.4' stroke-linecap='round'/%3E%3Cline x1='2' y1='14' x2='8' y2='14' stroke='%23ffffff' stroke-width='2.4' stroke-linecap='round'/%3E%3Cline x1='20' y1='14' x2='26' y2='14' stroke='%23ffffff' stroke-width='2.4' stroke-linecap='round'/%3E%3Ccircle cx='14' cy='14' r='2.5' fill='%23E58A56' stroke='%23ffffff' stroke-width='1'/%3E%3C/svg%3E") 14 14, crosshair`;
/** Easing cúbico editorial (frenado orgánico estilo Apple Maps / Mapbox). */
const EASE_OUT_CUBIC = (t: number) => 1 - Math.pow(1 - t, 3);

function ringColorFor(marker: MapMarkerItem): string {
  const visual = markerVisual(marker);
  return visual.dashed ? '#64736F' : visual.fill;
}

function buildFocusRingsGeoJson(coords: Coordinates | null, color: string): GeoJsonData {
  if (!coords) return EMPTY;
  const [cx, cy] = toLocal(coords.lon, coords.lat);
  const radii = [8, 18, 32];
  const features = radii.map((radius, idx) => {
    const ring: Array<[number, number]> = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ring.push(toLonLat(cx + radius * Math.cos(a), cy + radius * Math.sin(a)));
    }
    return {
      type: 'Feature' as const,
      properties: { ringIndex: idx, color },
      geometry: { type: 'LineString' as const, coordinates: ring },
    };
  });
  return { type: 'FeatureCollection', features };
}

function buildMarkersGeoJson(
  markers: MapMarkerItem[],
  selectedMarkerId: string | null,
  draftCoords: Coordinates | null,
): GeoJsonData {
  const features: Array<{
    type: 'Feature';
    properties: { id: string; color: string; stroke: string; isSelected: boolean; isDraft: boolean };
    geometry: { type: 'Point'; coordinates: [number, number] };
  }> = markers.map((m) => {
    const visual = markerVisual(m);
    return {
      type: 'Feature',
      properties: {
        id: m.id,
        color: visual.fill,
        stroke: visual.stroke,
        isSelected: m.id === selectedMarkerId,
        isDraft: false,
      },
      geometry: { type: 'Point', coordinates: [m.coords.lon, m.coords.lat] },
    };
  });

  if (draftCoords) {
    features.push({
      type: 'Feature',
      properties: {
        id: '__draft__',
        color: '#397D9B',
        stroke: '#FFFFFF',
        isSelected: true,
        isDraft: true,
      },
      geometry: { type: 'Point', coordinates: [draftCoords.lon, draftCoords.lat] },
    });
  }

  return { type: 'FeatureCollection', features };
}

const ZONE_COLOR_EXPR = [
  'match',
  ['get', 'zoneCategory'],
  'playa',
  ZONE_CATEGORY_META.playa.color,
  'canal',
  ZONE_CATEGORY_META.canal.color,
  'zona_turistica',
  ZONE_CATEGORY_META.zona_turistica.color,
  '#14322F',
] as const;

function buildCoastalDayStyle(bundle: OfflineGeoDataBundle): StyleSpecification {
  return {
    version: 8,
    name: 'Trazaplastic Cartagena 3D · costero realista offline',
    sky: {
      'sky-color': '#1b556e',
      'sky-horizon-blend': 0.58,
      'horizon-color': '#8ec4cf',
      'horizon-fog-blend': 0.72,
      'fog-color': '#2e6f84',
      'fog-ground-blend': 0.42,
    },
    light: {
      anchor: 'map',
      color: '#fff8ec',
      intensity: 0.72,
      position: [1.3, 210, 32],
    },
    sources: {
      land: { type: 'geojson', data: bundle.land },
      parks: { type: 'geojson', data: bundle.parks },
      water: { type: 'geojson', data: bundle.water },
      roads: { type: 'geojson', data: bundle.roads },
      buildings: { type: 'geojson', data: bundle.buildings },
      zones: { type: 'geojson', data: bundle.zones },
      links: { type: 'geojson', data: EMPTY },
      route: { type: 'geojson', data: EMPTY },
      focusRings: { type: 'geojson', data: EMPTY },
      points: { type: 'geojson', data: EMPTY },
    },
    layers: [
      {
        id: 'sea-background',
        type: 'background',
        paint: { 'background-color': MAP_COLORS.seaDeep },
      },
      // Batimetría caribeña realista en 3 capas: plataforma turquesa, aguas someras y espuma de oleaje
      {
        id: 'land-reef-outer',
        type: 'line',
        source: 'land',
        paint: {
          'line-color': MAP_COLORS.reefOuter,
          'line-opacity': 0.46,
          'line-blur': 12,
          'line-width': ['interpolate', ['linear'], ['zoom'], 11.5, 24, 16, 52],
        },
      },
      {
        id: 'land-reef-mid',
        type: 'line',
        source: 'land',
        paint: {
          'line-color': MAP_COLORS.reefMid,
          'line-opacity': 0.5,
          'line-blur': 5,
          'line-width': ['interpolate', ['linear'], ['zoom'], 11.5, 10, 16, 24],
        },
      },
      {
        id: 'land-coast-foam',
        type: 'line',
        source: 'land',
        paint: {
          'line-color': MAP_COLORS.coastFoam,
          'line-opacity': 0.56,
          'line-blur': 1,
          'line-width': ['interpolate', ['linear'], ['zoom'], 11.5, 2, 16, 4.4],
        },
      },
      {
        id: 'land-fill',
        type: 'fill',
        source: 'land',
        paint: {
          'fill-color': MAP_COLORS.land,
          'fill-outline-color': MAP_COLORS.landOutline,
        },
      },
      // Playas de Cartagena con arena húmeda, arena dorada seca y borde de espuma
      {
        id: 'beaches-wet-sand',
        type: 'line',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 1],
        paint: {
          'line-color': MAP_COLORS.beachWet,
          'line-opacity': 0.72,
          'line-blur': 2,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 16.5, 11],
        },
      },
      {
        id: 'beaches-dry-sand',
        type: 'fill',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 1],
        paint: {
          'fill-color': MAP_COLORS.beach,
          'fill-outline-color': MAP_COLORS.beachEdge,
          'fill-opacity': 0.98,
        },
      },
      {
        id: 'beaches-surf-foam',
        type: 'line',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 1],
        paint: {
          'line-color': '#eefaf8',
          'line-opacity': 0.55,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.2, 16.5, 2.8],
          'line-dasharray': [3.5, 2.2],
        },
      },
      // Parques tropicales y vegetación costera
      {
        id: 'parks-fill',
        type: 'fill',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 0],
        paint: {
          'fill-color': MAP_COLORS.park,
          'fill-outline-color': MAP_COLORS.parkOutline,
          'fill-opacity': 0.96,
        },
      },
      // Lagunas internas, bahía y canales con orilla turquesa
      {
        id: 'water-shore',
        type: 'line',
        source: 'water',
        paint: {
          'line-color': MAP_COLORS.reefMid,
          'line-opacity': 0.48,
          'line-blur': 2,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3, 16.5, 8],
        },
      },
      {
        id: 'water-fill',
        type: 'fill',
        source: 'water',
        paint: {
          'fill-color': MAP_COLORS.sea,
          'fill-outline-color': '#62bac5',
        },
      },
      {
        id: 'zones-fill',
        type: 'fill',
        source: 'zones',
        paint: {
          'fill-color': ZONE_COLOR_EXPR as unknown as string,
          'fill-opacity': 0.05,
        },
      },
      {
        id: 'zones-outline',
        type: 'line',
        source: 'zones',
        paint: {
          'line-color': ZONE_COLOR_EXPR as unknown as string,
          'line-opacity': 0.65,
          'line-width': 1.3,
          'line-dasharray': [4, 2.5],
        },
      },
      // Red vial con perfilado sutil para profundidad urbana realista
      {
        id: 'roads-local',
        type: 'line',
        source: 'roads',
        filter: ['==', ['get', 'tier'], 0],
        minzoom: 13.5,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MAP_COLORS.roadLocal,
          'line-width': ['interpolate', ['linear'], ['zoom'], 13.5, 0.9, 17, 3.4],
        },
      },
      {
        id: 'roads-secondary-casing',
        type: 'line',
        source: 'roads',
        filter: ['==', ['get', 'tier'], 1],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MAP_COLORS.roadDarkCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 2.2, 16.5, 6.2],
        },
      },
      {
        id: 'roads-secondary',
        type: 'line',
        source: 'roads',
        filter: ['==', ['get', 'tier'], 1],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MAP_COLORS.roadCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 1.3, 16.5, 4.6],
        },
      },
      {
        id: 'roads-primary-casing',
        type: 'line',
        source: 'roads',
        filter: ['==', ['get', 'tier'], 2],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MAP_COLORS.roadDarkCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 3.2, 16.5, 9.0],
        },
      },
      {
        id: 'roads-primary',
        type: 'line',
        source: 'roads',
        filter: ['==', ['get', 'tier'], 2],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MAP_COLORS.roadFill,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 2.1, 16.5, 6.8],
        },
      },
      // Oclusión ambiental y sombra proyectada en suelo bajo las 3.303 edificaciones OSM
      {
        id: 'buildings-ao-shadow',
        type: 'fill',
        source: 'buildings',
        minzoom: 12.6,
        paint: {
          'fill-color': MAP_COLORS.buildingShadow,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12.6, 0.22, 15.5, 0.44],
          'fill-translate': [3.2, 3.2],
          'fill-translate-anchor': 'map',
        },
      },
      // 3.303 edificaciones OSM: tonos coloniales cálidos en baja altura hasta torres blancas costeras en Bocagrande
      {
        id: 'buildings-3d',
        type: 'fill-extrusion',
        source: 'buildings',
        paint: {
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-vertical-gradient': true,
          'fill-extrusion-opacity': 0.97,
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['get', 'height'],
            3,
            MAP_COLORS.buildingColonial,
            9,
            MAP_COLORS.buildingLow,
            18,
            MAP_COLORS.buildingLight,
            34,
            MAP_COLORS.buildingMid,
            58,
            MAP_COLORS.buildingTall,
            95,
            MAP_COLORS.buildingDark,
          ],
        },
      },
      {
        id: 'focus-rings-line',
        type: 'line',
        source: 'focusRings',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['match', ['get', 'ringIndex'], 0, 2.4, 1, 1.5, 1],
          'line-opacity': ['match', ['get', 'ringIndex'], 0, 0.95, 1, 0.6, 0.3],
        },
      },
      // Conexiones ilustrativas (todas las oportunidades hacia su comprador)
      {
        id: 'links-line',
        type: 'line',
        source: 'links',
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': MARKER_COLORS.buyer,
          'line-width': 1.6,
          'line-dasharray': [2, 2],
          'line-opacity': 0.5,
        },
      },
      // Halo suave bajo la ruta activa para contraste sobre edificaciones 3D
      {
        id: 'route-glow',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'kind'], 'real'],
            MARKER_COLORS.recovery,
            MARKER_COLORS.buyer,
          ],
          'line-width': 7.5,
          'line-opacity': 0.22,
        },
      },
      // Ruta seleccionada: trazado progresivo
      {
        id: 'route-illustrative',
        type: 'line',
        source: 'route',
        filter: ['==', ['get', 'kind'], 'illustrative'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'pickup'], true], '#FFE390', MARKER_COLORS.buyer],
          'line-width': 3,
          'line-dasharray': [2, 1.6],
          'line-opacity': 0.95,
        },
      },
      {
        id: 'route-real',
        type: 'line',
        source: 'route',
        filter: ['==', ['get', 'kind'], 'real'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MARKER_COLORS.recovery,
          'line-width': 3.2,
          'line-opacity': 0.95,
        },
      },
      {
        id: 'points-halo',
        type: 'circle',
        source: 'points',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-opacity': ['case', ['get', 'isSelected'], 0.28, 0.18],
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            13,
            ['case', ['get', 'isSelected'], 13, 9],
            16,
            ['case', ['get', 'isSelected'], 12, 9],
            18,
            ['case', ['get', 'isSelected'], 11, 8],
          ],
        },
      },
      {
        id: 'points-core',
        type: 'circle',
        source: 'points',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            13,
            ['case', ['get', 'isSelected'], 6, 5],
            16.5,
            ['case', ['get', 'isSelected'], 5.5, 4.5],
            18,
            ['case', ['get', 'isSelected'], 5, 4.2],
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': ['get', 'stroke'],
        },
      },
    ],
  };
}

type RouteTarget = { from: [number, number]; to: [number, number]; real: boolean } | null;

function resolveRoute(
  markers: MapMarkerItem[],
  selectedMarkerId: string | null,
): RouteTarget {
  const route = collectionRoute(markers, selectedMarkerId);
  if (route) return {
    from: [route.pickup.coords.lon, route.pickup.coords.lat],
    to: [route.center.coords.lon, route.center.coords.lat],
    real: false,
  };
  const selected = markers.find((m) => m.id === selectedMarkerId);
  if (!selected || selected.entityKind !== 'opportunity' || !selected.linkedBuyerId) return null;
  const buyer = markers.find(
    (m) => m.entityKind === 'buyer' && m.sourceId === selected.linkedBuyerId,
  );
  if (!buyer) return null;
  return {
    from: [selected.coords.lon, selected.coords.lat],
    to: [buyer.coords.lon, buyer.coords.lat],
    real: isRealRoute(selected),
  };
}

export const MapLibreCartagena3D = forwardRef<MapCameraController, MapLibreEngineProps>(
  function MapLibreCartagena3D(
    {
      markers,
      selectedMarkerId,
      draftCoords,
      pickMode,
      selectedZoneId,
      activeCategory,
      showLinks,
      showLabels,
      onSelectMarker,
      onSelectZoneId,
      onPickCoords,
      onModeChange,
      onWebGLFailed,
      onReady,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const markerRefs = useRef<Map<string, MapLibreMarker>>(new Map());
    const draftMarkerRef = useRef<MapLibreMarker | null>(null);
    const zoneLabelRefs = useRef<MapLibreMarker[]>([]);
    const paddingRef = useRef<StagePadding>({ ...ZERO_PADDING });
    const motionSeqRef = useRef<number>(0);
    const driftRef = useRef<{
      enabled: boolean;
      raf: number;
      last: number;
      baseBearing: number;
      basePitch: number;
      targetNx: number;
      targetNy: number;
      curNx: number;
      curNy: number;
    }>({
      enabled: false,
      raf: 0,
      last: 0,
      baseBearing: LANDING_CAMERA.bearing,
      basePitch: LANDING_CAMERA.pitch,
      targetNx: 0,
      targetNy: 0,
      curNx: 0,
      curNy: 0,
    });
    const veilSnapshotRef = useRef<{
      center: [number, number];
      zoom: number;
      pitch: number;
      bearing: number;
    } | null>(null);
    const routeAnimRef = useRef<{ raf: number; timer: number }>({ raf: 0, timer: 0 });
    const [mapReady, setMapReady] = useState(false);
    const [pinLabelsVisible, setPinLabelsVisible] = useState<boolean>(OVERVIEW_CAMERA.zoom < 16.2);

    const onSelectMarkerRef = useRef(onSelectMarker);
    const onSelectZoneIdRef = useRef(onSelectZoneId);
    const onPickCoordsRef = useRef(onPickCoords);
    const onModeChangeRef = useRef(onModeChange);
    const onWebGLFailedRef = useRef(onWebGLFailed);
    const onReadyRef = useRef(onReady);
    const pickModeRef = useRef(pickMode);
    const markersRef = useRef(markers);
    const showLabelsRef = useRef(showLabels);

    onSelectMarkerRef.current = onSelectMarker;
    onSelectZoneIdRef.current = onSelectZoneId;
    onPickCoordsRef.current = onPickCoords;
    onModeChangeRef.current = onModeChange;
    onWebGLFailedRef.current = onWebGLFailed;
    onReadyRef.current = onReady;
    pickModeRef.current = pickMode;
    markersRef.current = markers;
    showLabelsRef.current = showLabels;

    useEffect(() => {
      let cancelled = false;
      let map: MapLibreMap | null = null;
      let canvas: HTMLCanvasElement | null = null;
      const handleContextLost = () => onWebGLFailedRef.current();
      const drift = driftRef.current;
      const routeAnim = routeAnimRef.current;

      async function initMap() {
        if (!containerRef.current) return;

        try {
          const [land, parks, water, roads, buildings, zones] = await Promise.all([
            fetch('/data/cartagena-land.geojson').then((r) => r.json() as Promise<GeoJsonData>),
            fetch('/data/cartagena-parks.geojson').then((r) => r.json() as Promise<GeoJsonData>),
            fetch('/data/cartagena-water.geojson').then((r) => r.json() as Promise<GeoJsonData>),
            fetch('/data/cartagena-roads.geojson').then((r) => r.json() as Promise<GeoJsonData>),
            fetch('/data/cartagena-buildings.geojson').then(
              (r) => r.json() as Promise<GeoJsonData>,
            ),
            fetch('/data/cartagena-zones.geojson').then((r) => r.json() as Promise<GeoJsonData>),
          ]);

          if (cancelled || !containerRef.current) return;

          map = new MapLibreMap({
            container: containerRef.current,
            style: buildCoastalDayStyle({ land, parks, water, roads, buildings, zones }),
            center: LANDING_CAMERA.center,
            zoom: LANDING_CAMERA.zoom,
            pitch: LANDING_CAMERA.pitch,
            bearing: LANDING_CAMERA.bearing,
            minZoom: MIN_ZOOM,
            maxZoom: MAX_ZOOM,
            maxPitch: 68,
            pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
            canvasContextAttributes: {
              antialias: true,
              powerPreference: 'high-performance',
            },
            fadeDuration: 0,
            attributionControl: false,
          });

          mapRef.current = map;

          let loaded = false;
          const loadWatchdog = window.setTimeout(() => {
            if (!cancelled && !loaded) onWebGLFailedRef.current();
          }, 8000);

          map.on('load', () => {
            loaded = true;
            window.clearTimeout(loadWatchdog);
            if (cancelled || !map) return;

            const labelSpecs: Array<{ name: string; coords: [number, number]; water?: boolean }> = [
              { name: 'MAR CARIBE', coords: [-75.5635, 10.418], water: true },
              { name: 'BAHÍA DE CARTAGENA', coords: [-75.5457, 10.3979], water: true },
              { name: 'BOCAGRANDE', coords: [-75.5546, 10.4045] },
              { name: 'EL LAGUITO', coords: [-75.5622, 10.3972] },
              { name: 'CASTILLOGRANDE', coords: [-75.5526, 10.3935] },
              { name: 'CENTRO HISTÓRICO', coords: [-75.5502, 10.4242] },
              { name: 'GETSEMANÍ', coords: [-75.5462, 10.4202] },
            ];
            for (const spec of labelSpecs) {
              const el = document.createElement('div');
              el.className =
                'pointer-events-none select-none text-[10px] font-medium uppercase whitespace-nowrap';
              el.style.color = spec.water ? '#8db5be' : '#a5c5cb';
              el.style.letterSpacing = spec.water ? '0.18em' : '0.11em';
              el.style.textShadow = '0 1px 4px #071921';
              el.style.display = showLabelsRef.current ? '' : 'none';
              el.style.opacity = showLabelsRef.current ? '1' : '0';
              el.textContent = spec.name;
              const m = new MapLibreMarker({ element: el, anchor: 'center' })
                .setLngLat(spec.coords)
                .addTo(map);
              zoneLabelRefs.current.push(m);
            }

            setMapReady(true);
            setPinLabelsVisible(map.getZoom() < 16.2);
            onModeChangeRef.current(map.getPitch() > 8);
            onReadyRef.current();
          });

          map.on('zoom', () => {
            if (!map) return;
            const visible = map.getZoom() < 16.2;
            setPinLabelsVisible((prev) => (prev === visible ? prev : visible));
          });

          map.on('pitchend', () => {
            if (map) onModeChangeRef.current(map.getPitch() > 8);
          });

          // Si el usuario manipula manualmente la cámara, pausamos la deriva al instante
          map.on('movestart', (e) => {
            if (e.originalEvent && driftRef.current.enabled) {
              driftRef.current.enabled = false;
              cancelAnimationFrame(driftRef.current.raf);
              driftRef.current.raf = 0;
            }
          });

          map.on('click', 'points-core', (e) => {
            if (pickModeRef.current) return;
            const id = e.features?.[0]?.properties?.id;
            if (typeof id === 'string') {
              const found = markersRef.current.find((m) => m.id === id);
              if (found) onSelectMarkerRef.current(found);
            }
          });

          map.on('mouseenter', 'points-core', () => {
            if (map) map.getCanvas().style.cursor = pickModeRef.current ? PICK_MODE_CURSOR : 'pointer';
          });
          map.on('mouseleave', 'points-core', () => {
            if (map) map.getCanvas().style.cursor = pickModeRef.current ? PICK_MODE_CURSOR : '';
          });

          map.on('click', (e) => {
            if (pickModeRef.current) {
              const lon = Math.round(e.lngLat.lng * 1e6) / 1e6;
              const lat = Math.round(e.lngLat.lat * 1e6) / 1e6;
              onPickCoordsRef.current({ lon, lat });
              return;
            }
            if (!map) return;
            const pointHits = map.queryRenderedFeatures(e.point, {
              layers: ['points-core', 'points-halo'],
            });
            if (pointHits.length > 0) return;

            const zoneFeatures = map.queryRenderedFeatures(e.point, { layers: ['zones-fill'] });
            const zoneId = zoneFeatures[0]?.properties?.id;
            if (typeof zoneId === 'string') onSelectZoneIdRef.current(zoneId);
          });

          map.on('error', (ev) => {
            const message = String(ev.error?.message ?? '');
            if (message.toLowerCase().includes('webgl')) onWebGLFailedRef.current();
          });

          canvas = map.getCanvas();
          canvas.addEventListener('webglcontextlost', handleContextLost);
        } catch {
          if (!cancelled) onWebGLFailedRef.current();
        }
      }

      void initMap();

      return () => {
        cancelled = true;
        setMapReady(false);
        cancelAnimationFrame(drift.raf);
        cancelAnimationFrame(routeAnim.raf);
        window.clearTimeout(routeAnim.timer);
        if (canvas) canvas.removeEventListener('webglcontextlost', handleContextLost);
        for (const m of markerRefs.current.values()) m.remove();
        markerRefs.current.clear();
        draftMarkerRef.current?.remove();
        draftMarkerRef.current = null;
        for (const l of zoneLabelRefs.current) l.remove();
        zoneLabelRefs.current = [];
        if (map) map.remove();
        mapRef.current = null;
      };
    }, []);

    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      map.getCanvas().style.cursor = pickMode ? PICK_MODE_CURSOR : '';
    }, [pickMode, mapReady]);

    // Filtro territorial, visibilidad de polígonos y etiquetas (ocultas en la portada)
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;

      for (const lbl of zoneLabelRefs.current) {
        const el = lbl.getElement();
        el.style.display = showLabels ? '' : 'none';
        el.style.opacity = showLabels ? '1' : '0';
      }

      const categoryFilter =
        activeCategory === 'all'
          ? null
          : (['==', ['get', 'zoneCategory'], activeCategory] as FilterSpecification);

      if (map.getLayer('zones-fill')) {
        map.setLayoutProperty('zones-fill', 'visibility', showLabels ? 'visible' : 'none');
        map.setFilter('zones-fill', categoryFilter);
        map.setPaintProperty('zones-fill', 'fill-opacity', [
          'case',
          ['==', ['get', 'id'], selectedZoneId ?? ''],
          0.16,
          activeCategory === 'all' ? 0.04 : 0.11,
        ]);
      }
      if (map.getLayer('zones-outline')) {
        map.setLayoutProperty('zones-outline', 'visibility', showLabels ? 'visible' : 'none');
        map.setFilter('zones-outline', categoryFilter);
        map.setPaintProperty('zones-outline', 'line-width', [
          'case',
          ['==', ['get', 'id'], selectedZoneId ?? ''],
          2.2,
          1.2,
        ]);
      }
      // En /mapa los puntos se renderizan como pines estilo ReLoop; los círculos WebGL quedan para el pin borrador
      const pointLayerFilter: FilterSpecification | null = showLabels
        ? ['==', ['get', 'isDraft'], true]
        : null;
      if (map.getLayer('points-halo')) {
        map.setLayoutProperty('points-halo', 'visibility', showLabels ? 'visible' : 'none');
        map.setFilter('points-halo', pointLayerFilter);
      }
      if (map.getLayer('points-core')) {
        map.setLayoutProperty('points-core', 'visibility', showLabels ? 'visible' : 'none');
        map.setFilter('points-core', pointLayerFilter);
      }
    }, [activeCategory, selectedZoneId, showLabels, mapReady]);

    // Puntos exactos sobre el terreno
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      const source = map.getSource('points') as GeoJSONSource | undefined;
      source?.setData(buildMarkersGeoJson(markers, selectedMarkerId, draftCoords));
    }, [markers, selectedMarkerId, draftCoords, mapReady]);

    // Anillo de enfoque
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      const source = map.getSource('focusRings') as GeoJSONSource | undefined;
      if (!source) return;

      if (draftCoords) {
        source.setData(buildFocusRingsGeoJson(draftCoords, '#397D9B'));
        return;
      }
      const selected = markers.find((m) => m.id === selectedMarkerId);
      source.setData(
        selected ? buildFocusRingsGeoJson(selected.coords, ringColorFor(selected)) : EMPTY,
      );
    }, [draftCoords, markers, selectedMarkerId, mapReady]);

    // Conexiones Bézier ilustrativas hacia compradores
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      const source = map.getSource('links') as GeoJSONSource | undefined;
      if (!source) return;

      if (!showLinks) {
        source.setData(EMPTY);
        return;
      }

      const buyersById = new Map(
        markers.filter((m) => m.entityKind === 'buyer').map((b) => [b.sourceId, b]),
      );

      const features = markers
        .filter((m) => m.entityKind === 'opportunity' && m.linkedBuyerId)
        .map((op) => {
          const buyer = op.linkedBuyerId ? buyersById.get(op.linkedBuyerId) : undefined;
          if (!buyer) return null;
          return {
            type: 'Feature' as const,
            properties: { id: `${op.id}-${buyer.id}` },
            geometry: {
              type: 'LineString' as const,
              coordinates: bezierArc(
                [op.coords.lon, op.coords.lat],
                [buyer.coords.lon, buyer.coords.lat],
                40,
              ),
            },
          };
        })
        .filter((f): f is NonNullable<typeof f> => f !== null);

      source.setData({ type: 'FeatureCollection', features });
    }, [markers, showLinks, mapReady]);

    // Trazado progresivo de la ruta Bézier de la selección
    useEffect(() => {
      const map = mapRef.current;
      const anim = routeAnimRef.current;
      if (!map || !mapReady) return;
      const source = map.getSource('route') as GeoJSONSource | undefined;
      if (!source) return;

      cancelAnimationFrame(anim.raf);
      window.clearTimeout(anim.timer);

      const target = resolveRoute(markers, selectedMarkerId);
      if (!target) {
        source.setData(EMPTY);
        return;
      }

      const arc = bezierArc(target.from, target.to, 64);
      const kind = target.real ? 'real' : 'illustrative';
      const draw = (progress: number) => {
        const count = Math.max(2, Math.round(progress * (arc.length - 1)) + 1);
        source.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: { kind, pickup: Boolean(collectionRoute(markers, selectedMarkerId)) },
              geometry: { type: 'LineString', coordinates: arc.slice(0, count) },
            },
          ],
        });
      };

      if (cameraMs(1) === 0) {
        draw(1);
        return;
      }

      draw(0);
      const duration = 1100;
      anim.timer = window.setTimeout(() => {
        const t0 = performance.now();
        const step = (now: number) => {
          const x = Math.min(1, (now - t0) / duration);
          draw(1 - Math.pow(1 - x, 3));
          if (x < 1) anim.raf = requestAnimationFrame(step);
        };
        anim.raf = requestAnimationFrame(step);
      }, 450);

      return () => {
        cancelAnimationFrame(anim.raf);
        window.clearTimeout(anim.timer);
      };
    }, [markers, selectedMarkerId, mapReady]);

    // Pin visual de coordenada reconocida / punto borrador en /mapa
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;

      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;

      if (!showLabels || !draftCoords) return;

      const wrap = document.createElement('div');
      wrap.className = 'pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap';
      wrap.style.zIndex = '30';

      const pill = document.createElement('span');
      pill.className =
        'block rounded-[7px] px-2 py-1 text-left text-[10px] leading-tight font-medium';
      pill.style.backgroundColor = 'rgba(16, 36, 46, 0.94)';
      pill.style.color = '#dcebea';
      pill.style.border = '1px solid #63DBF6';
      pill.style.boxShadow = '0 0 0 1px #63DBF6, 0 4px 14px rgba(6, 23, 32, 0.55)';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'block font-medium text-[#dcebea]';
      titleSpan.textContent = 'Ubicación reconocida';

      const coordSpan = document.createElement('span');
      coordSpan.className = 'tp-num mt-0.5 block text-[9.5px] font-medium text-[#63DBF6]';
      coordSpan.textContent = formatCoordsLabel(draftCoords);

      pill.appendChild(titleSpan);
      pill.appendChild(coordSpan);
      wrap.appendChild(pill);

      const orbWrap = document.createElement('span');
      orbWrap.className = 'relative grid h-6 w-6 place-items-center';

      const orb = document.createElement('span');
      orb.className =
        'relative grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold leading-none';
      orb.style.backgroundColor = '#63DBF6';
      orb.style.color = '#10242e';
      orb.style.border = '2px solid #ffffff';
      orb.style.boxShadow = '0 0 0 4px rgba(99, 219, 246, 0.3), 0 0 16px rgba(99, 219, 246, 0.75)';
      orb.textContent = '+';
      orbWrap.appendChild(orb);
      wrap.appendChild(orbWrap);

      draftMarkerRef.current = new MapLibreMarker({ element: wrap, anchor: 'bottom' })
        .setLngLat([draftCoords.lon, draftCoords.lat])
        .addTo(map);
    }, [draftCoords, showLabels, mapReady]);

    // Pines estilo ReLoop_Cartagena_3D (etiqueta oscura + orbe luminoso con anillo integrado sin temblor)
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;

      for (const m of markerRefs.current.values()) m.remove();
      markerRefs.current.clear();

      if (!showLabels) return;

      for (const item of markers) {
        const statusMeta = MAP_STATUS_META[item.status];
        const isSelected = item.id === selectedMarkerId;
        const visual = markerVisual(item);
        const glyph = markerSymbol(item);
        const subStatus = markerShortStatus(item);
        const activeOpp = isActiveOpportunity(item);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('aria-label', `${item.title} — ${statusMeta.label}`);
        btn.setAttribute('aria-pressed', String(isSelected));
        // Jamás aplicar transform/scale al nodo raíz de MapLibreMarker (choca con el translate de MapLibre y provoca temblor)
        btn.className =
          'tp-map-pin group flex cursor-pointer flex-col items-center gap-1 border-0 bg-transparent p-0 whitespace-nowrap select-none';
        btn.style.zIndex = isSelected ? '20' : item.entityKind === 'collection' ? '15' : '10';

        if (pinLabelsVisible || isSelected || item.entityKind === 'collection') {
          const pill = document.createElement('span');
          pill.className =
            'tp-map-pin-pill pointer-events-none block rounded-[8px] px-2.5 py-1 text-left text-[10px] leading-tight font-medium';
          pill.style.backgroundColor = 'rgba(12, 30, 39, 0.94)';
          pill.style.color = '#e3f1f0';
          pill.style.border = `1px ${visual.dashed ? 'dashed' : 'solid'} ${isSelected ? visual.fill : `${visual.fill}b0`}`;
          pill.style.boxShadow = isSelected
            ? `inset 0 1px 0 rgba(255,255,255,0.16), 0 0 0 1px ${visual.fill}, 0 6px 18px rgba(5, 19, 27, 0.62)`
            : 'inset 0 1px 0 rgba(255,255,255,0.12), 0 4px 14px rgba(5, 19, 27, 0.52)';

          const titleSpan = document.createElement('span');
          titleSpan.className = 'block font-medium text-[#e3f1f0]';
          titleSpan.textContent = item.shortLabel;

          const subSpan = document.createElement('span');
          subSpan.className = 'mt-0.5 block text-[9.5px] font-medium';
          subSpan.style.color = visual.fill;
          subSpan.textContent = subStatus;

          pill.appendChild(titleSpan);
          pill.appendChild(subSpan);
          btn.appendChild(pill);
        }

        const orbWrap = document.createElement('span');
        orbWrap.className = 'pointer-events-none relative grid h-6 w-6 place-items-center';

        if (activeOpp && pinLabelsVisible) {
          const ring = document.createElement('span');
          ring.className = 'tp-pulse-ring';
          ring.style.setProperty('--tp-pulse-color', visual.fill);
          orbWrap.appendChild(ring);
        }

        const orb = document.createElement('span');
        orb.className =
          'tp-map-pin-orb relative grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold leading-none';
        orb.style.backgroundColor = visual.fill;
        orb.style.color = '#10242e';
        orb.style.border = `2px ${visual.dashed ? 'dashed' : 'solid'} #e1eeee`;
        orb.style.boxShadow = `0 0 0 4px ${visual.fill}33, 0 0 16px ${visual.fill}88`;
        orb.textContent = glyph;
        orbWrap.appendChild(orb);
        btn.appendChild(orbWrap);

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onSelectMarkerRef.current(item);
        });

        const marker = new MapLibreMarker({ element: btn, anchor: 'bottom' })
          .setLngLat([item.coords.lon, item.coords.lat])
          .addTo(map);
        markerRefs.current.set(item.id, marker);
      }
    }, [markers, selectedMarkerId, pinLabelsVisible, showLabels, mapReady]);

    useImperativeHandle(
      ref,
      () => {
        const withPadding = () => ({
          padding: paddingRef.current,
          essential: true,
          easing: EASE_OUT_CUBIC,
        });

        const stopDrift = () => {
          const d = driftRef.current;
          cancelAnimationFrame(d.raf);
          d.raf = 0;
        };

        const runDriftLoop = () => {
          const d = driftRef.current;
          const map = mapRef.current;
          if (!d.enabled || !map) return;
          cancelAnimationFrame(d.raf);
          d.baseBearing = map.getBearing();
          d.basePitch = map.getPitch();
          d.curNx = 0;
          d.curNy = 0;
          d.last = performance.now();

          const tick = (now: number) => {
            const currentMap = mapRef.current;
            if (!d.enabled || !currentMap) return;
            // Limita a ~30fps en órbita pasiva y 1 sola llamada atómica jumpTo (evita doble render WebGL)
            if (now - d.last >= 32) {
              if (document.visibilityState === 'visible' && !currentMap.isMoving()) {
                const dt = Math.min(0.08, (now - d.last) / 1000);
                d.baseBearing += CAMERA_MOTION.driftDegPerSecond * dt;
                const ease = 1 - Math.exp(-3.2 * dt);
                d.curNx += (d.targetNx - d.curNx) * ease;
                d.curNy += (d.targetNy - d.curNy) * ease;
                currentMap.jumpTo({
                  bearing: d.baseBearing + d.curNx * 4.5,
                  pitch: Math.max(46, Math.min(64, d.basePitch - d.curNy * 1.8)),
                });
              }
              d.last = now;
            }
            d.raf = requestAnimationFrame(tick);
          };
          d.raf = requestAnimationFrame(tick);
        };

        const scheduleDriftAfterMove = (seq: number) => {
          const map = mapRef.current;
          if (!map || !driftRef.current.enabled) return;
          if (map.isMoving()) {
            map.once('moveend', () => {
              if (seq === motionSeqRef.current && driftRef.current.enabled) {
                runDriftLoop();
              }
            });
          } else {
            runDriftLoop();
          }
        };

        const beginCameraMove = (map: MapLibreMap): number => {
          stopDrift();
          motionSeqRef.current += 1;
          map.stop();
          return motionSeqRef.current;
        };

        return {
          rotateLeft: () => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              bearing: map.getBearing() - 32,
              duration: cameraMs(340),
              ...withPadding(),
            });
          },
          rotateRight: () => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              bearing: map.getBearing() + 32,
              duration: cameraMs(340),
              ...withPadding(),
            });
          },
          zoomIn: () => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              zoom: Math.min(MAX_ZOOM, map.getZoom() + 0.9),
              duration: cameraMs(300),
              ...withPadding(),
            });
          },
          zoomOut: () => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              zoom: Math.max(MIN_ZOOM, map.getZoom() - 0.9),
              duration: cameraMs(300),
              ...withPadding(),
            });
          },
          toggle3D: () => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            const nextPitch = map.getPitch() > 8 ? 0 : 58;
            map.easeTo({ pitch: nextPitch, duration: cameraMs(480), ...withPadding() });
            onModeChangeRef.current(nextPitch > 8);
          },
          flyToOverview: () => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              ...OVERVIEW_CAMERA,
              duration: cameraMs(850),
              ...withPadding(),
            });
            onModeChangeRef.current(true);
          },
          flyToZone: (zone: TerritorialZone) => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              center: zone.camera.center,
              zoom: zone.camera.zoom,
              pitch: zone.camera.pitch,
              bearing: zone.camera.bearing,
              duration: cameraMs(900),
              ...withPadding(),
            });
            onModeChangeRef.current(zone.camera.pitch > 8);
          },
          fitCollection: (from, to) => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            const pad = paddingRef.current;
            map.fitBounds([[Math.min(from.lon, to.lon), Math.min(from.lat, to.lat)],
              [Math.max(from.lon, to.lon), Math.max(from.lat, to.lat)]], {
              padding: { left: pad.left + 90, right: pad.right + 90, top: pad.top + 135, bottom: pad.bottom + 158 },
              duration: cameraMs(850), maxZoom: 17, pitch: 0, bearing: 0, linear: true,
            });
            onModeChangeRef.current(false);
          },
          flyToMarker: (marker: MapMarkerItem) => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              center: [marker.coords.lon, marker.coords.lat],
              zoom: 16.8,
              pitch: 58,
              bearing: map.getBearing() + 14,
              duration: cameraMs(950),
              ...withPadding(),
            });
            onModeChangeRef.current(true);
          },
          flyToCoords: (coords: Coordinates, zoom = 16.8) => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              center: [coords.lon, coords.lat],
              zoom: Math.min(MAX_ZOOM, zoom),
              pitch: 58,
              duration: cameraMs(880),
              ...withPadding(),
            });
            onModeChangeRef.current(true);
          },
          orbitCoords: (coords: Coordinates) => {
            const map = mapRef.current;
            if (!map) return;
            beginCameraMove(map);
            map.easeTo({
              center: [coords.lon, coords.lat],
              zoom: 17.5,
              pitch: 62,
              bearing: map.getBearing() + 95,
              duration: cameraMs(2200),
              ...withPadding(),
            });
            onModeChangeRef.current(true);
          },
          flyToPose: (pose: CameraPose, opts) => {
            const map = mapRef.current;
            if (!map) return;
            if (pose.padding) paddingRef.current = pose.padding;
            const seq = beginCameraMove(map);
            const dur = cameraMs(opts?.duration ?? 1150);
            if (dur === 0) {
              map.jumpTo({
                center: pose.center,
                zoom: pose.zoom,
                pitch: pose.pitch,
                bearing: pose.bearing,
                padding: paddingRef.current,
              });
            } else {
              map.easeTo({
                center: pose.center,
                zoom: pose.zoom,
                pitch: pose.pitch,
                bearing: pose.bearing,
                duration: dur,
                ...withPadding(),
              });
            }
            onModeChangeRef.current(pose.pitch > 8);
            scheduleDriftAfterMove(seq);
          },

          applyView: (view, opts) => {
            const map = mapRef.current;
            if (!map) return;
            if (opts?.padding) paddingRef.current = opts.padding;
            const cam = view === 'landing' ? LANDING_CAMERA : OVERVIEW_CAMERA;
            veilSnapshotRef.current = null;
            const seq = beginCameraMove(map);

            if (opts?.immediate || cameraMs(1) === 0) {
              map.jumpTo({ ...cam, padding: paddingRef.current });
            } else if (opts?.fly) {
              map.flyTo({
                ...cam,
                curve: 1.18,
                duration: cameraMs(1250),
                ...withPadding(),
              });
            } else {
              map.easeTo({ ...cam, duration: cameraMs(700), ...withPadding() });
            }
            onModeChangeRef.current(cam.pitch > 8);
            scheduleDriftAfterMove(seq);
          },

          setPadding: (padding, opts) => {
            const map = mapRef.current;
            if (paddingEquals(padding, paddingRef.current)) return;
            paddingRef.current = padding;
            if (!map) return;
            // Si hay un vuelo activo (p. ej. clic en marcador o punto exacto), no lo cancelamos
            if (map.isMoving() && !opts?.immediate) return;
            if (opts?.immediate || cameraMs(1) === 0) {
              map.jumpTo({ padding });
            } else {
              map.easeTo({
                padding,
                duration: cameraMs(550),
                essential: true,
                easing: EASE_OUT_CUBIC,
              });
            }
          },

          setDrift: (enabled) => {
            const next = enabled && cameraMs(1) !== 0;
            driftRef.current.enabled = next;
            if (next) scheduleDriftAfterMove(motionSeqRef.current);
            else stopDrift();
          },

          setInteraction: (level: StageInteraction) => {
            const map = mapRef.current;
            if (!map) return;
            const full = level === 'full';
            const drag = level === 'drag' || full;
            const toggle = (handler: { enable: () => void; disable: () => void }, on: boolean) =>
              on ? handler.enable() : handler.disable();
            toggle(map.dragPan, drag);
            toggle(map.dragRotate, drag);
            toggle(map.scrollZoom, full);
            toggle(map.boxZoom, full);
            toggle(map.doubleClickZoom, full);
            toggle(map.keyboard, full);
            toggle(map.touchZoomRotate, full);
            toggle(map.touchPitch, full);
          },

          veilIn: () => {
            const map = mapRef.current;
            if (!map) return;
            if (!veilSnapshotRef.current) {
              const c = map.getCenter();
              veilSnapshotRef.current = {
                center: [c.lng, c.lat],
                zoom: map.getZoom(),
                pitch: map.getPitch(),
                bearing: map.getBearing(),
              };
            }
            const snap = veilSnapshotRef.current;
            map.easeTo({
              zoom: Math.max(MIN_ZOOM, snap.zoom - 0.9),
              pitch: Math.max(0, snap.pitch - 12),
              duration: cameraMs(DURATION.reveal * 4000),
              essential: true,
            });
          },
          veilOut: () => {
            const map = mapRef.current;
            const snap = veilSnapshotRef.current;
            if (!map || !snap) return;
            veilSnapshotRef.current = null;
            map.easeTo({
              ...snap,
              padding: paddingRef.current,
              duration: cameraMs(1100),
              essential: true,
            });
          },

          setPointerOffset: (nx: number, ny: number) => {
            driftRef.current.targetNx = nx;
            driftRef.current.targetNy = ny;
          },
        } satisfies MapCameraController;
      },
      [],
    );

    return (
      <div className="relative h-full w-full bg-map-sea-deep">
        <div
          ref={containerRef}
          className="h-full w-full"
          aria-label="Mapa 3D interactivo de Cartagena con datos locales de OpenStreetMap"
        />
      </div>
    );
  },
);
