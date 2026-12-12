import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { toLocal, toLonLat } from '@/lib/geoProjection';
import { collectionRoute } from './collectionRoute';
import { CAMERA_MOTION, cameraMs } from '@/lib/motion';
import type { Coordinates, MapMarkerItem, TerritorialZone } from '@/types/domain';
import type { CameraPose, MapCameraController, MapEngineProps } from './mapController';
import {
  MAP_COLORS,
  MAP_STATUS_META,
  MARKER_COLORS,
  ZERO_PADDING,
  isActiveOpportunity,
  isRealRoute,
  markerShortStatus,
  markerSymbol,
  markerVisual,
  paddingEquals,
  type StageInteraction,
  type StagePadding,
  type StageViewId,
} from './mapConstants';
import type { LocalCartagenaDataset } from './useCartagenaGeoData';

interface CameraState {
  x: number;
  y: number;
  bearing: number;
  pitch: number;
  zoom: number;
  pt: number;
  pr: number;
  pb: number;
  pl: number;
}

interface ProjectedBuilding {
  h: number;
  known: number;
  p: number[];
  x: number;
  y: number;
}

const VIEWS: Record<StageViewId, Omit<CameraState, 'pt' | 'pr' | 'pb' | 'pl'>> = {
  overview: { x: 260, y: -70, bearing: -0.3, pitch: 0.93, zoom: 1.05 },
  landing: { x: 120, y: -20, bearing: -0.56, pitch: 1.08, zoom: 1.22 },
};

const MAX_ZOOM = 16;

function MobileRoute({ from, to }: {
  from: { left: number; top: number };
  to: { left: number; top: number };
}) {
  const maskId = useId();
  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const x = (from.left + to.left) / 2 - dy * 0.22;
  const y = (from.top + to.top) / 2 + dx * 0.22 - Math.min(40, Math.hypot(dx, dy) * 0.15);
  const d = `M${from.left},${from.top} Q${x},${y} ${to.left},${to.top}`;
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <path className="tp-route-reveal" d={d} pathLength="1" stroke="white" strokeWidth="10" />
        </mask>
      </defs>
      <path d={d} mask={`url(#${maskId})`} stroke="#ffe390" strokeWidth="3.5" strokeDasharray="6 5" strokeLinecap="round" />
    </svg>
  );
}

function prepareRoads(roads: LocalCartagenaDataset['roads']) {
  const groups = [new Path2D(), new Path2D(), new Path2D()];
  for (const [group, points] of roads) {
    const path = groups[group];
    if (!path || points.length < 4) continue;
    path.moveTo(points[0]!, points[1]!);
    for (let i = 2; i + 1 < points.length; i += 2) path.lineTo(points[i]!, points[i + 1]!);
  }
  return groups;
}

const SECTOR_LABELS: Array<{ name: string; pos: [number, number]; water?: boolean }> = [
  { name: 'MAR CARIBE', pos: toLocal(-75.5618, 10.4206), water: true },
  { name: 'BAHÍA DE CARTAGENA', pos: toLocal(-75.5457, 10.3979), water: true },
  { name: 'BOCAGRANDE', pos: toLocal(-75.5546, 10.4035) },
  { name: 'GETSEMANÍ', pos: toLocal(-75.546, 10.4206) },
  { name: 'CASTILLOGRANDE', pos: toLocal(-75.5526, 10.394) },
];

function viewportOf(cam: CameraState, W: number, H: number) {
  const availW = Math.max(120, W - cam.pl - cam.pr);
  const availH = Math.max(120, H - cam.pt - cam.pb);
  const cosP = Math.cos(cam.pitch);
  const S =
    Math.min(availW / 2850, availH / (2900 * Math.max(1, cosP / Math.cos(0.93)))) * cam.zoom;
  return { cx: cam.pl + availW / 2, cy: cam.pt + availH * 0.53, S, cosP };
}

export const CartagenaCanvasFallback = forwardRef<MapCameraController, MapEngineProps & { mobile?: boolean }>(
  function CartagenaCanvasFallback(
    {
      mobile = false,
      markers,
      selectedMarkerId,
      draftCoords,
      pickMode,
      showLinks,
      showLabels,
      onSelectMarker,
      onPickCoords,
      onModeChange,
      onReady,
    },
    ref,
  ) {
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const datasetRef = useRef<LocalCartagenaDataset | null>(null);
    const buildingsRef = useRef<ProjectedBuilding[]>([]);
    const cameraRef = useRef<CameraState>({ ...VIEWS.landing, ...(mobile && { pitch: 0, bearing: 0 }), pt: 0, pr: 0, pb: 0, pl: 0 });
    const animRef = useRef<number>(0);
    const rafRef = useRef<number>(0);
    const driftRef = useRef<{ enabled: boolean; raf: number; last: number }>({
      enabled: false,
      raf: 0,
      last: 0,
    });
    const interactionRef = useRef<StageInteraction>('full');
    const veilSnapshotRef = useRef<CameraState | null>(null);
    const routeProgressRef = useRef<number>(1);
    const roadsRef = useRef<Path2D[]>([]);
    const destinationRef = useRef<CameraState | null>(null);
    const routeAnimRef = useRef<{ raf: number; timer: number }>({ raf: 0, timer: 0 });
    const draggingRef = useRef<{ x: number; y: number; id: number } | null>(null);
    const touchesRef = useRef(new Map<number, { x: number; y: number }>());
    const suppressPickRef = useRef(false);
    const sizeRef = useRef<{ w: number; h: number; dpr: number }>({ w: 0, h: 0, dpr: 1 });
    const paddingRef = useRef<StagePadding>({ ...ZERO_PADDING });

    const [loaded, setLoaded] = useState(false);
    const [pinPositions, setPinPositions] = useState<
      Array<{ marker: MapMarkerItem; left: number; top: number; visible: boolean }>
    >([]);
    const [labelPositions, setLabelPositions] = useState<
      Array<{ name: string; water: boolean; left: number; top: number; visible: boolean }>
    >([]);

    const markersRef = useRef(markers);
    const selectedIdRef = useRef(selectedMarkerId);
    const draftCoordsRef = useRef(draftCoords);
    const showLinksRef = useRef(showLinks);
    const onModeChangeRef = useRef(onModeChange);
    const onReadyRef = useRef(onReady);
    markersRef.current = markers;
    selectedIdRef.current = selectedMarkerId;
    draftCoordsRef.current = draftCoords;
    showLinksRef.current = showLinks;
    onModeChangeRef.current = onModeChange;
    onReadyRef.current = onReady;

    const drawRef = useRef<(routeOnly?: boolean) => void>(() => {});

    drawRef.current = (routeOnly = false) => {
      const canvas = canvasRef.current;
      const data = datasetRef.current;
      const { w: W, h: H, dpr } = sizeRef.current;
      if (!canvas || !data || !W || !H) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const camera = cameraRef.current;
      const cosB = Math.cos(camera.bearing);
      const sinB = Math.sin(camera.bearing);
      const { cx, cy, S, cosP } = viewportOf(camera, W, H);
      const sinP = Math.sin(camera.pitch);

      const project = (x: number, y: number, z = 0): [number, number] => {
        const dx = x - camera.x;
        const dy = y - camera.y;
        const u = dx * cosB + dy * sinB;
        const v = -dx * sinB + dy * cosB;
        return [cx + u * S, cy - v * S * cosP - z * S * sinP * 1.2];
      };

      const ring = (arr: number[], z = 0, close = true) => {
        for (let i = 0; i < arr.length; i += 2) {
          const px = arr[i];
          const py = arr[i + 1];
          if (px === undefined || py === undefined) continue;
          const p = project(px, py, z);
          if (i === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        }
        if (close) ctx.closePath();
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#1d6c84');
      grad.addColorStop(0.55, MAP_COLORS.sea);
      grad.addColorStop(1, MAP_COLORS.seaDeep);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      for (const [outer, holes] of data.land) {
        ctx.beginPath();
        ring(outer);
        for (const hole of holes) ring(hole);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(55, 159, 178, 0.45)';
        ctx.lineWidth = 22;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(220, 247, 245, 0.5)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = MAP_COLORS.land;
        ctx.fill('evenodd');
        ctx.strokeStyle = MAP_COLORS.landOutline;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      for (const [kind, poly] of data.parks) {
        ctx.beginPath();
        ring(poly);
        if (kind) {
          ctx.strokeStyle = MAP_COLORS.beachWet;
          ctx.lineWidth = 4;
          ctx.stroke();
        }
        ctx.fillStyle = kind ? MAP_COLORS.beach : MAP_COLORS.park;
        ctx.fill();
      }

      for (const [, poly] of data.water) {
        ctx.beginPath();
        ring(poly);
        ctx.fillStyle = MAP_COLORS.sea;
        ctx.fill();
        ctx.strokeStyle = MAP_COLORS.seaDeep;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      const roadColors = [MAP_COLORS.roadLocal, MAP_COLORS.roadCasing, MAP_COLORS.roadFill];
      const roadWidths = [1.5, 4, 7];
      for (let group = 0; group < 3; group++) {
        ctx.strokeStyle = roadColors[group] ?? MAP_COLORS.roadFill;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const width = Math.max(0.45, (roadWidths[group] ?? 1.5) * S);
        const path = roadsRef.current[group];
        if (mobile && path) {
          ctx.save();
          ctx.translate(cx - camera.x * S, cy + camera.y * S);
          ctx.scale(S, -S);
          ctx.lineWidth = width / S;
          ctx.stroke(path);
          ctx.restore();
        } else {
          ctx.beginPath();
          for (const [kind, line] of data.roads) {
            if (kind === group) ring(line, 0, false);
          }
          ctx.lineWidth = width;
          ctx.stroke();
        }
      }

      const sorted: Array<[number, ProjectedBuilding]> = [];
      for (const b of buildingsRef.current) {
        const center = project(b.x, b.y, b.h * 0.5);
        if (center[0] < -85 || center[0] > W + 85 || center[1] < -100 || center[1] > H + 110) {
          continue;
        }
        sorted.push([-(b.x - camera.x) * sinB + (b.y - camera.y) * cosB, b]);
      }
      sorted.sort((a, b) => b[0] - a[0]);

      for (const [, b] of sorted) {
        const pts: Array<[number, number]> = [];
        for (let j = 0; j < b.p.length; j += 2) {
          const px = b.p[j];
          const py = b.p[j + 1];
          if (px !== undefined && py !== undefined) pts.push(project(px, py));
        }
        const lift = b.h * S * sinP * 1.2;
        if (lift > 1.2) {
          ctx.beginPath();
          for (let j = 0; j < pts.length; j++) {
            const pt = pts[j];
            if (!pt) continue;
            if (j === 0) ctx.moveTo(pt[0] + 2.2, pt[1] + 2.2);
            else ctx.lineTo(pt[0] + 2.2, pt[1] + 2.2);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(7, 27, 36, 0.34)';
          ctx.fill();
        }
        if (lift > 0.65) {
          const walls: Array<{ a: [number, number]; c: [number, number]; depth: number }> = [];
          for (let j = 0; j < pts.length; j++) {
            const a = pts[j];
            const c = pts[(j + 1) % pts.length];
            if (a && c) walls.push({ a, c, depth: (a[1] + c[1]) / 2 });
          }
          walls.sort((a, c) => a.depth - c.depth);
          for (const { a, c } of walls) {
            const dx = c[0] - a[0];
            const dy = c[1] - a[1];
            const shade = Math.abs(dx) / (Math.hypot(dx, dy) || 1);
            ctx.fillStyle =
              b.h > 55
                ? shade > 0.73
                  ? '#c9d6d6'
                  : '#93a6a8'
                : shade > 0.73
                  ? '#b8a48f'
                  : '#8c7a69';
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(c[0], c[1]);
            ctx.lineTo(c[0], c[1] - lift);
            ctx.lineTo(a[0], a[1] - lift);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.beginPath();
        for (let j = 0; j < pts.length; j++) {
          const pt = pts[j];
          if (!pt) continue;
          if (j === 0) ctx.moveTo(pt[0], pt[1] - lift);
          else ctx.lineTo(pt[0], pt[1] - lift);
        }
        ctx.closePath();
        ctx.fillStyle =
          b.h > 85
            ? MAP_COLORS.buildingDark
            : b.h > 45
              ? MAP_COLORS.buildingTall
              : b.h > 18
                ? MAP_COLORS.buildingLight
                : b.h > 9
                  ? MAP_COLORS.buildingLow
                  : MAP_COLORS.buildingColonial;
        ctx.fill();
        if (b.h > 38) {
          ctx.strokeStyle = '#d0e5df80';
          ctx.lineWidth = 0.45;
          ctx.stroke();
        }
      }

      // Curva Bézier en pantalla entre dos puntos (progreso 0..1)
      const strokeArc = (
        a: [number, number],
        b: [number, number],
        progress: number,
        color: string,
        width: number,
        dashed: boolean,
        alpha: number,
      ) => {
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const cxp = mx - dy * 0.22;
        const cyp = my + dx * 0.22 - Math.min(40, Math.hypot(dx, dy) * 0.15);
        if (progress <= 0) return;
        const t = progress;
        const u = 1 - t;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(
          u * a[0] + t * cxp, u * a[1] + t * cyp,
          u * u * a[0] + 2 * u * t * cxp + t * t * b[0],
          u * u * a[1] + 2 * u * t * cyp + t * t * b[1],
        );
        ctx.setLineDash(dashed ? [6, 5] : []);
        ctx.lineCap = 'round';
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
      };

      const buyers = new Map(
        markersRef.current.filter((m) => m.entityKind === 'buyer').map((b) => [b.sourceId, b]),
      );
      const projectMarker = (m: MapMarkerItem): [number, number] => {
        const loc = toLocal(m.coords.lon, m.coords.lat);
        return project(loc[0], loc[1], 8);
      };

      if (showLinksRef.current) {
        for (const m of markersRef.current) {
          if (m.entityKind !== 'opportunity' || !m.linkedBuyerId) continue;
          const buyer = buyers.get(m.linkedBuyerId);
          if (!buyer) continue;
          strokeArc(projectMarker(m), projectMarker(buyer), 1, MARKER_COLORS.buyer, 1.6, true, 0.55);
        }
      }

      // Ruta seleccionada: trazado progresivo, discontinuo si es ilustrativa
      const selected = markersRef.current.find((m) => m.id === selectedIdRef.current);
      const delivery = collectionRoute(markersRef.current, selectedIdRef.current);
      if (delivery && !mobile) {
        strokeArc(projectMarker(delivery.pickup), projectMarker(delivery.center),
          routeProgressRef.current, '#FFE390', 3.5, true, 1);
      }
      if (selected?.entityKind === 'opportunity' && selected.linkedBuyerId) {
        const buyer = buyers.get(selected.linkedBuyerId);
        if (buyer) {
          const real = isRealRoute(selected);
          strokeArc(
            projectMarker(selected),
            projectMarker(buyer),
            routeProgressRef.current,
            real ? MARKER_COLORS.recovery : MARKER_COLORS.buyer,
            3,
            !real,
            0.95,
          );
        }
      }

      const activeTargetCoords = draftCoordsRef.current ?? selected?.coords ?? null;
      const activeTargetColor = draftCoordsRef.current
        ? '#397D9B'
        : selected
          ? markerVisual(selected).dashed
            ? '#64736F'
            : markerVisual(selected).fill
          : '#397D9B';

      if (activeTargetCoords) {
        const loc = toLocal(activeTargetCoords.lon, activeTargetCoords.lat);
        for (const radius of [16, 32, 54]) {
          ctx.beginPath();
          for (let i = 0; i <= 36; i++) {
            const a = (i * Math.PI) / 18;
            const p = project(loc[0] + radius * Math.cos(a), loc[1] + radius * Math.sin(a), 1);
            if (i === 0) ctx.moveTo(p[0], p[1]);
            else ctx.lineTo(p[0], p[1]);
          }
          ctx.closePath();
          ctx.strokeStyle = activeTargetColor;
          ctx.lineWidth = radius === 16 ? 2.4 : radius === 32 ? 1.5 : 1;
          ctx.globalAlpha = radius === 16 ? 0.95 : radius === 32 ? 0.55 : 0.28;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      if (routeOnly) return;
      setPinPositions(
        markersRef.current.map((marker) => {
          const loc = toLocal(marker.coords.lon, marker.coords.lat);
          const [left, top] = project(loc[0], loc[1], 2);
          const visible = left >= 16 && left <= W - 16 && top >= 50 && top <= H - 40;
          return { marker, left, top, visible };
        }),
      );

      setLabelPositions(
        SECTOR_LABELS.map((lbl) => {
          const [left, top] = project(lbl.pos[0], lbl.pos[1]);
          const visible = left >= 45 && left <= W - 45 && top >= 55 && top <= H - 65;
          return { name: lbl.name, water: Boolean(lbl.water), left, top, visible };
        }),
      );
    };

    const scheduleDraw = () => {
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          drawRef.current();
        });
      }
    };

    const animateCamera = (
      target: Partial<CameraState>,
      duration = 450,
      flight = false,
    ) => {
      cancelAnimationFrame(animRef.current);
      const start = { ...cameraRef.current };
      const end: CameraState = { ...start, ...target, ...(mobile && { pitch: 0, bearing: 0 }) };
      const deltaBearing = Math.atan2(
        Math.sin(end.bearing - start.bearing),
        Math.cos(end.bearing - start.bearing),
      );
      const travel = Math.hypot(end.x - start.x, end.y - start.y);
      const flyArc =
        flight && start.zoom > 3 && end.zoom > 3 ? Math.min(1.6, Math.log1p(travel / 250)) : 0;

      onModeChangeRef.current(end.pitch > 0.1);

      if (mobile) duration = Math.min(duration, flight ? 680 : travel > 20 ? 540 : 280);
      if (cameraMs(1) === 0 || duration === 0) {
        destinationRef.current = null;
        animRef.current = 0;
        cameraRef.current = end;
        drawRef.current();
        return;
      }

      destinationRef.current = end;
      const t0 = performance.now();
      const step = (t: number) => {
        const x = Math.max(0, Math.min(1, (t - t0) / duration));
        const e = x * x * (3 - 2 * x);
        const pos = flight ? 1 - Math.pow(1 - e, 1.65) : e;
        cameraRef.current = {
          x: start.x + (end.x - start.x) * pos,
          y: start.y + (end.y - start.y) * pos,
          bearing: start.bearing + deltaBearing * e,
          pitch: start.pitch + (end.pitch - start.pitch) * e,
          zoom:
            start.zoom *
            Math.pow(end.zoom / start.zoom, e) *
            Math.exp(-flyArc * Math.sin(Math.PI * e)),
          pt: start.pt + (end.pt - start.pt) * e,
          pr: start.pr + (end.pr - start.pr) * e,
          pb: start.pb + (end.pb - start.pb) * e,
          pl: start.pl + (end.pl - start.pl) * e,
        };
        if (x < 1) {
          animRef.current = requestAnimationFrame(step);
        } else {
          cameraRef.current = end;
          animRef.current = 0;
          destinationRef.current = null;
        }
        drawRef.current();
      };
      animRef.current = requestAnimationFrame(step);
    };

    const padTarget = (): Pick<CameraState, 'pt' | 'pr' | 'pb' | 'pl'> => ({
      pt: paddingRef.current.top,
      pr: paddingRef.current.right,
      pb: paddingRef.current.bottom,
      pl: paddingRef.current.left,
    });

    useEffect(() => {
      let active = true;
      const routeAnim = routeAnimRef.current;
      const drift = driftRef.current;
      fetch(mobile ? '/data/cartagena-mobile.json' : '/data/cartagena-local.json')
        .then((res) => res.json() as Promise<LocalCartagenaDataset>)
        .then((data) => {
          if (!active) return;
          datasetRef.current = data;
          if (mobile && typeof Path2D !== 'undefined') roadsRef.current = prepareRoads(data.roads);
          buildingsRef.current = data.buildings.map(([h, known, p]) => {
            let x = 0;
            let y = 0;
            for (let i = 0; i < p.length; i += 2) {
              x += p[i] ?? 0;
              y += p[i + 1] ?? 0;
            }
            const count = p.length / 2 || 1;
            return { h, known, p, x: x / count, y: y / count };
          });
          setLoaded(true);
          drawRef.current();
          onReadyRef.current();
        })
        .catch(() => {
          // Estado vacío: el escenario conserva el color de mar
        });

      return () => {
        active = false;
        cancelAnimationFrame(animRef.current);
        cancelAnimationFrame(rafRef.current);
        cancelAnimationFrame(routeAnim.raf);
        cancelAnimationFrame(drift.raf);
        window.clearTimeout(routeAnim.timer);
      };
    }, []);

    useEffect(() => {
      if (!loaded) return;
      scheduleDraw();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [markers, selectedMarkerId, draftCoords, showLinks, loaded]);

    // Trazado progresivo de la ruta de la selección
    useEffect(() => {
      const anim = routeAnimRef.current;
      cancelAnimationFrame(anim.raf);
      window.clearTimeout(anim.timer);
      const selected = markersRef.current.find((marker) => marker.id === selectedMarkerId);
      const hasRoute = (!mobile && selected?.entityKind === 'report') || selected?.linkedBuyerId;
      if (!hasRoute || cameraMs(1) === 0) {
        routeProgressRef.current = 1;
        scheduleDraw();
        return;
      }
      routeProgressRef.current = 0;
      anim.timer = window.setTimeout(() => {
        const t0 = performance.now();
        const step = (now: number) => {
          const x = Math.max(0, Math.min(1, (now - t0) / (mobile ? 680 : 1100)));
          routeProgressRef.current = x * x * (3 - 2 * x);
          if (!animRef.current && !rafRef.current) drawRef.current(true);
          if (x < 1) anim.raf = requestAnimationFrame(step);
        };
        anim.raf = requestAnimationFrame(step);
      }, mobile ? 320 : 450);
      return () => {
        cancelAnimationFrame(anim.raf);
        window.clearTimeout(anim.timer);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedMarkerId]);

    useEffect(() => {
      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (!wrap || !canvas) return;

      const resize = () => {
        const rect = wrap.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
        sizeRef.current = { w: rect.width, h: rect.height, dpr };
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        drawRef.current();
      };

      const observer = new ResizeObserver(resize);
      observer.observe(wrap);
      resize();

      return () => observer.disconnect();
    }, []);

    useImperativeHandle(
      ref,
      () => {
        const startDrift = () => {
          const d = driftRef.current;
          cancelAnimationFrame(d.raf);
          d.last = performance.now();
          const tick = (now: number) => {
            if (!d.enabled) return;
            if (now - d.last >= 33) {
              const dt = Math.min(0.1, (now - d.last) / 1000);
              d.last = now;
              if (!animRef.current) {
                cameraRef.current.bearing +=
                  (CAMERA_MOTION.driftDegPerSecond * Math.PI * dt) / 180;
                drawRef.current();
              }
            }
            d.raf = requestAnimationFrame(tick);
          };
          d.raf = requestAnimationFrame(tick);
        };

        return {
          rotateLeft: () => animateCamera({ bearing: cameraRef.current.bearing - 0.35 }),
          rotateRight: () => animateCamera({ bearing: cameraRef.current.bearing + 0.35 }),
          zoomIn: () =>
            animateCamera({ zoom: Math.min(cameraRef.current.zoom * 1.35, MAX_ZOOM) }),
          zoomOut: () => animateCamera({ zoom: Math.max(cameraRef.current.zoom / 1.35, 0.7) }),
          toggle3D: () => {
            const nextPitch =
              cameraRef.current.pitch > 0.1 ? 0 : cameraRef.current.zoom > 4 ? 1.12 : 0.93;
            animateCamera({ pitch: nextPitch });
          },
          flyToOverview: () =>
            animateCamera({ ...VIEWS.overview, ...padTarget() }, 900, true),
          flyToZone: (zone: TerritorialZone) => {
            const [x, y] = toLocal(zone.center[0], zone.center[1]);
            animateCamera(
              { x, y, bearing: -0.7, pitch: 1.06, zoom: 5.5, ...padTarget() },
              1000,
              true,
            );
          },
          fitCollection: (from, to) => {
            const [x1, y1] = toLocal(from.lon, from.lat);
            const [x2, y2] = toLocal(to.lon, to.lat);
            const pad = padTarget();
            const { w, h } = sizeRef.current;
            // Deja libres los controles superiores y la ficha del recorrido.
            pad.pt += w < 768 ? 52 : 0;
            pad.pb += w < 768 ? 125 : 110;
            const scale = viewportOf({ ...cameraRef.current, ...pad, zoom: 1, pitch: 0 }, w, h).S;
            const zoom = Math.min(10,
              Math.max(120, w - pad.pl - pad.pr - 165) / Math.max(1, Math.abs(x2 - x1)) / scale,
              Math.max(90, h - pad.pt - pad.pb - 155) / Math.max(1, Math.abs(y2 - y1)) / scale);
            animateCamera({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, pitch: 0, bearing: 0, zoom, ...pad }, 700);
          },
          flyToMarker: (marker: MapMarkerItem) => {
            const [x, y] = toLocal(marker.coords.lon, marker.coords.lat);
            animateCamera(
              {
                x,
                y,
                bearing: cameraRef.current.bearing + 0.3,
                pitch: 1.14,
                zoom: 10.5,
                ...padTarget(),
              },
              1200,
              true,
            );
          },
          flyToCoords: (coords: Coordinates) => {
            const [x, y] = toLocal(coords.lon, coords.lat);
            animateCamera(
              { x, y, bearing: -0.75, pitch: 1.12, zoom: 9.5, ...padTarget() },
              1050,
              true,
            );
          },
          orbitCoords: (coords: Coordinates) => {
            const [x, y] = toLocal(coords.lon, coords.lat);
            animateCamera(
              {
                x,
                y,
                bearing: cameraRef.current.bearing + 1.5,
                pitch: 1.15,
                zoom: 10.8,
                ...padTarget(),
              },
              2100,
              false,
            );
          },
          flyToPose: (pose: CameraPose, opts) => {
            if (pose.padding) paddingRef.current = pose.padding;
            const [x, y] = toLocal(pose.center[0], pose.center[1]);
            const zoom = Math.max(1.0, Math.min(12, Math.pow(1.9, pose.zoom - 13.4)));
            const pitch = (pose.pitch * Math.PI) / 180;
            const bearing = (pose.bearing * Math.PI) / 180;
            animateCamera(
              { x, y, zoom, pitch, bearing, ...padTarget() },
              cameraMs(opts?.duration ?? 1400),
              true,
            );
          },

          applyView: (view, opts) => {
            if (opts?.padding) paddingRef.current = opts.padding;
            veilSnapshotRef.current = null;
            const target = { ...VIEWS[view], ...padTarget() };
            if (opts?.immediate) animateCamera(target, 0);
            else if (opts?.fly) animateCamera(target, CAMERA_MOTION.flyMs, true);
            else animateCamera(target, CAMERA_MOTION.easeMs, false);
          },

          setPadding: (padding, opts) => {
            if (paddingEquals(padding, paddingRef.current)) return;
            paddingRef.current = padding;
            if (mobile && destinationRef.current && !opts?.immediate) {
              Object.assign(destinationRef.current, padTarget());
              return;
            }
            animateCamera(padTarget(), opts?.immediate ? 0 : CAMERA_MOTION.paddingMs, false);
          },

          setDrift: (enabled) => {
            driftRef.current.enabled = enabled && !mobile && cameraMs(1) !== 0;
            if (driftRef.current.enabled) startDrift();
            else cancelAnimationFrame(driftRef.current.raf);
          },

          setInteraction: (level) => {
            interactionRef.current = level;
            if (level === 'none') {
              touchesRef.current.clear();
              draggingRef.current = null;
            }
          },

          veilIn: () => {
            if (!veilSnapshotRef.current) veilSnapshotRef.current = { ...cameraRef.current };
            const snap = veilSnapshotRef.current;
            animateCamera(
              { zoom: Math.max(0.8, snap.zoom * 0.78), pitch: Math.max(0.4, snap.pitch - 0.2) },
              1700,
              false,
            );
          },
          veilOut: () => {
            const snap = veilSnapshotRef.current;
            if (!snap) return;
            veilSnapshotRef.current = null;
            animateCamera({ ...snap, ...padTarget() }, 1100, false);
          },
          setPointerOffset: () => {
          },
        } satisfies MapCameraController;
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [],
    );

    const canInteract = () => interactionRef.current !== 'none';
    const route = mobile && showLabels ? collectionRoute(markers, selectedMarkerId) : null;
    const pickup = route && pinPositions.find((pin) => pin.marker.id === route.pickup.id);
    const center = route && pinPositions.find((pin) => pin.marker.id === route.center.id);
    const endPointer = ({ pointerId }: { pointerId: number }) => {
      const touches = touchesRef.current;
      if (draggingRef.current?.id === pointerId) draggingRef.current = null;
      if (touches.delete(pointerId) && touches.size === 1) {
        const remaining = touches.entries().next().value;
        if (remaining) draggingRef.current = { id: remaining[0], ...remaining[1] };
      }
    };

    return (
      <div
        ref={wrapRef}
        className="relative h-full w-full touch-none overflow-hidden bg-map-sea-deep"
        onPointerDown={(e) => {
          if (!canInteract()) return;
          if (e.target !== canvasRef.current && (!mobile || e.pointerType !== 'touch')) return;
          cancelAnimationFrame(animRef.current);
          animRef.current = 0;
          destinationRef.current = null;
          (e.target as Element).setPointerCapture(e.pointerId);
          if (mobile && e.pointerType === 'touch') {
            const touches = touchesRef.current;
            if (!touches.size) suppressPickRef.current = false;
            touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (touches.size > 1) {
              for (const id of touches.keys()) {
                if (e.currentTarget.hasPointerCapture(id) || !e.currentTarget.isConnected) continue;
                e.currentTarget.setPointerCapture(id);
              }
              suppressPickRef.current = true;
              draggingRef.current = null;
              return;
            }
          } else {
            suppressPickRef.current = false;
          }
          draggingRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const touches = touchesRef.current;
          const previous = touches.get(e.pointerId);
          if (previous) {
            touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (touches.size > 1) {
              const other = [...touches].find(([id]) => id !== e.pointerId)?.[1];
              if (!other || interactionRef.current !== 'full') return;
              const previousGap = Math.hypot(previous.x - other.x, previous.y - other.y);
              if (previousGap < 1) return;
              const nextGap = Math.hypot(e.clientX - other.x, e.clientY - other.y);
              const cam = cameraRef.current;
              const { w, h } = sizeRef.current;
              const { cx, cy, S } = viewportOf(cam, w, h);
              const rect = e.currentTarget.getBoundingClientRect();
              const x = (previous.x + other.x) / 2 - rect.left - cx;
              const y = (previous.y + other.y) / 2 - rect.top - cy;
              cam.zoom = Math.max(0.7, Math.min(MAX_ZOOM, cam.zoom * nextGap / previousGap));
              const nextScale = viewportOf(cam, w, h).S;
              cam.x = Math.max(-2400, Math.min(2400, cam.x + x / S - (x + (e.clientX - previous.x) / 2) / nextScale));
              cam.y = Math.max(-2900, Math.min(2900, cam.y - y / S + (y + (e.clientY - previous.y) / 2) / nextScale));
              scheduleDraw();
              return;
            }
          }
          const dragging = draggingRef.current;
          if (!dragging || dragging.id !== e.pointerId) return;
          if (mobile && !suppressPickRef.current) {
            if (Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) < 6) return;
            suppressPickRef.current = true;
          }
          const cam = cameraRef.current;
          const { w: W, h: H } = sizeRef.current;
          const { S, cosP } = viewportOf(cam, W, H);
          const dx = (e.clientX - dragging.x) / S;
          const dy = (e.clientY - dragging.y) / (S * Math.max(0.25, cosP));
          const cosB = Math.cos(cam.bearing);
          const sinB = Math.sin(cam.bearing);
          cam.x = Math.max(-2400, Math.min(2400, cam.x - (dx * cosB + dy * sinB)));
          cam.y = Math.max(-2900, Math.min(2900, cam.y - (dx * sinB - dy * cosB)));
          draggingRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          scheduleDraw();
        }}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onLostPointerCapture={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) endPointer(e);
        }}
      >
        <canvas
          ref={canvasRef}
          className={`block h-full w-full ${
            pickMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
          }`}
          aria-label="Mapa interactivo de Cartagena"
          onClick={(e) => {
            if (!pickMode || (mobile && suppressPickRef.current)) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            const cam = cameraRef.current;
            const { w: W, h: H } = sizeRef.current;
            const cosB = Math.cos(cam.bearing);
            const sinB = Math.sin(cam.bearing);
            const { cx, cy, S, cosP } = viewportOf(cam, W, H);
            const u = (sx - cx) / S;
            const v = (cy - sy) / (S * Math.max(0.25, cosP));
            const x = cam.x + u * cosB - v * sinB;
            const y = cam.y + u * sinB + v * cosB;
            const [lon, lat] = toLonLat(x, y);
            onPickCoords({
              lon: Math.round(lon * 1e6) / 1e6,
              lat: Math.round(lat * 1e6) / 1e6,
            });
          }}
          onWheel={(e) => {
            if (interactionRef.current !== 'full') return;
            e.preventDefault();
            cameraRef.current.zoom = Math.max(
              0.7,
              Math.min(MAX_ZOOM, cameraRef.current.zoom * Math.exp(-e.deltaY * 0.0018)),
            );
            scheduleDraw();
          }}
        />

        {pickup && center && <MobileRoute key={pickup.marker.id} from={pickup} to={center} />}
        {showLabels && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {labelPositions.map(
              (lbl) =>
                lbl.visible && (
                  <div
                    key={lbl.name}
                    style={{
                      left: `${lbl.left}px`,
                      top: `${lbl.top}px`,
                      color: lbl.water ? '#8db5be' : '#a5c5cb',
                      letterSpacing: lbl.water ? '0.18em' : '0.11em',
                      textShadow: '0 1px 4px #071921',
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] font-medium whitespace-nowrap uppercase"
                  >
                    {lbl.name}
                  </div>
                ),
            )}
          </div>
        )}

        {showLabels && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {pinPositions.map(({ marker, left, top, visible }) => {
              if (!visible) return null;
              const statusMeta = MAP_STATUS_META[marker.status];
              const visual = markerVisual(marker);
              const isSelected = marker.id === selectedMarkerId;
              const showLabel = marker.entityKind === 'collection' || isSelected || (!mobile && cameraRef.current.zoom < 4.5);

              return (
                <button
                  key={marker.id}
                  type="button"
                  aria-label={`${marker.title} — ${statusMeta.label}`}
                  aria-pressed={isSelected}
                  onClick={(event) => {
                    if (mobile && event.detail && suppressPickRef.current) return;
                    onSelectMarker(marker);
                  }}
                  style={{ left, top: mobile ? top + 22 : top, zIndex: isSelected ? 20 : marker.entityKind === 'collection' ? 15 : 10 }}
                  className="tp-map-pin pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer flex-col items-center gap-1 select-none"
                >
                  {showLabel && (
                    <span
                      className="tp-map-pin-pill pointer-events-none block rounded-[7px] px-2 py-1 text-left text-[10px] leading-tight font-medium whitespace-nowrap"
                      style={{
                        backgroundColor: 'rgba(16, 36, 46, 0.92)',
                        color: '#dcebea',
                        border: `1px ${visual.dashed ? 'dashed' : 'solid'} ${isSelected ? visual.fill : `${visual.fill}99`}`,
                        boxShadow: isSelected
                          ? `0 0 0 1px ${visual.fill}, 0 4px 14px rgba(6, 23, 32, 0.55)`
                          : '0 3px 12px rgba(6, 23, 32, 0.5)',
                      }}
                    >
                      <span className="block font-medium text-[#dcebea]">{marker.shortLabel}</span>
                      <span className="mt-0.5 block text-[9.5px] font-medium" style={{ color: visual.fill }}>
                        {markerShortStatus(marker)}
                      </span>
                    </span>
                  )}
                  <span className={`pointer-events-none relative grid place-items-center ${mobile ? 'h-11 w-11' : 'h-6 w-6'}`}>
                    {!mobile && isActiveOpportunity(marker) && (
                      <span
                        className="tp-pulse-ring"
                        style={{ ['--tp-pulse-color' as string]: visual.fill }}
                      />
                    )}
                    <span
                      className="relative grid h-6 w-6 place-items-center rounded-full text-[12px] leading-none font-bold"
                      style={{
                        backgroundColor: visual.fill,
                        color: '#10242e',
                        border: `2px ${visual.dashed ? 'dashed' : 'solid'} #e1eeee`,
                        boxShadow: `0 0 0 4px ${visual.fill}33, 0 0 16px ${visual.fill}88`,
                      }}
                    >
                      {markerSymbol(marker)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  },
);
