export const CARTAGENA_ORIGIN = {
  lon: -75.552,
  lat: 10.409,
} as const;

export const METERS_PER_DEG_LAT = 110600;
export const METERS_PER_DEG_LON =
  111320 * Math.cos((CARTAGENA_ORIGIN.lat * Math.PI) / 180);

export const CARTAGENA_LOCAL_BOUNDS = [
  -1642.3202730508542,
  -2212.000000000149,
  1642.3202730524101,
  2211.9999999999527,
] as const;

/**
 * Comfortable WGS84 maxBounds around Cartagena with ocean padding so MapLibre GL JS
 * never reveals abrupt edges or missing external tiles in 100% offline mode.
 */
export const CARTAGENA_MAX_BOUNDS_WGS84: [[number, number], [number, number]] = [
  [-75.588, 10.376],
  [-75.512, 10.444],
];

/**
 * Exact forward projection from WGS84 (lon, lat) to ReLoop local meters (x, y).
 */
export function toLocal(lon: number, lat: number): [number, number] {
  return [
    (lon - CARTAGENA_ORIGIN.lon) * METERS_PER_DEG_LON,
    (lat - CARTAGENA_ORIGIN.lat) * METERS_PER_DEG_LAT,
  ];
}

/**
 * Exact inverse projection from ReLoop local meters (x, y) to WGS84 (lon, lat).
 */
export function toLonLat(x: number, y: number): [number, number] {
  return [
    x / METERS_PER_DEG_LON + CARTAGENA_ORIGIN.lon,
    y / METERS_PER_DEG_LAT + CARTAGENA_ORIGIN.lat,
  ];
}

/**
 * Finds the closest operational zone in Cartagena for any exact WGS84 coordinate.
 */
export function findNearestZone<T extends { id: string; center: [number, number] }>(
  lon: number,
  lat: number,
  zones: T[],
): T | null {
  if (zones.length === 0) return null;
  const [tx, ty] = toLocal(lon, lat);
  let best: T | null = null;
  let bestDist = Infinity;
  for (const zone of zones) {
    const [zx, zy] = toLocal(zone.center[0], zone.center[1]);
    const dist = Math.hypot(tx - zx, ty - zy);
    if (dist < bestDist) {
      bestDist = dist;
      best = zone;
    }
  }
  return best;
}

export const REFERENCE_LANDMARKS = {
  bocagrande: {
    id: 'bocagrande',
    name: 'Playa de Bocagrande',
    lon: -75.553918,
    lat: 10.406583,
  },
  elLaguito: {
    id: 'el-laguito',
    name: 'El Laguito',
    lon: -75.561815,
    lat: 10.398543,
  },
  centroHistorico: {
    id: 'centro-historico',
    name: 'Centro Histórico',
    lon: -75.550057,
    lat: 10.422245,
  },
  compradorIndustrial: {
    id: 'comprador-caribe',
    name: 'Empresa transformadora',
    lon: -75.538636,
    lat: 10.410321,
  },
} as const;
