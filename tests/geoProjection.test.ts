import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CARTAGENA_MAX_BOUNDS_WGS84,
  CARTAGENA_ORIGIN,
  REFERENCE_LANDMARKS,
  toLocal,
  toLonLat,
} from '@/lib/geoProjection';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

describe('Proyección Cartagena OSM (MapLibre 3D <-> Fallback Canvas)', () => {
  it('mantiene el origen exacto en (-75.552, 10.409)', () => {
    const [x, y] = toLocal(CARTAGENA_ORIGIN.lon, CARTAGENA_ORIGIN.lat);
    expect(x).toBeCloseTo(0, 8);
    expect(y).toBeCloseTo(0, 8);

    const [lon, lat] = toLonLat(0, 0);
    expect(lon).toBeCloseTo(-75.552, 6);
    expect(lat).toBeCloseTo(10.409, 6);
  });

  it('ubica Bocagrande, El Laguito, Centro Histórico y Comprador en WGS84 reales y coincide con el fallback Canvas', () => {
    const [[minLon, minLat], [maxLon, maxLat]] = CARTAGENA_MAX_BOUNDS_WGS84;

    for (const landmark of Object.values(REFERENCE_LANDMARKS)) {
      // 1. Real Cartagena WGS84 envelope
      expect(landmark.lon).toBeGreaterThan(-75.57);
      expect(landmark.lon).toBeLessThan(-75.53);
      expect(landmark.lat).toBeGreaterThan(10.39);
      expect(landmark.lat).toBeLessThan(10.43);

      // 2. Inside MapLibre offline maxBounds
      expect(landmark.lon).toBeGreaterThan(minLon);
      expect(landmark.lon).toBeLessThan(maxLon);
      expect(landmark.lat).toBeGreaterThan(minLat);
      expect(landmark.lat).toBeLessThan(maxLat);

      // 3. Round-trip Canvas local meters <-> MapLibre WGS84 matches sub-meter
      const [localX, localY] = toLocal(landmark.lon, landmark.lat);
      const [roundLon, roundLat] = toLonLat(localX, localY);
      expect(Math.abs(roundLon - landmark.lon)).toBeLessThan(1e-6);
      expect(Math.abs(roundLat - landmark.lat)).toBeLessThan(1e-6);
    }

    // Relative geography sanity checks in Cartagena:
    // Centro Histórico is north of Bocagrande; El Laguito is southwest of Bocagrande
    expect(REFERENCE_LANDMARKS.centroHistorico.lat).toBeGreaterThan(
      REFERENCE_LANDMARKS.bocagrande.lat,
    );
    expect(REFERENCE_LANDMARKS.elLaguito.lat).toBeLessThan(
      REFERENCE_LANDMARKS.bocagrande.lat,
    );
    expect(REFERENCE_LANDMARKS.elLaguito.lon).toBeLessThan(
      REFERENCE_LANDMARKS.bocagrande.lon,
    );
  });

  it('valida integridad de public/data/ extraído de ReLoop_Cartagena_3D.html y alineación exacta con cartagena-local.json', () => {
    const buildingsRaw = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, 'cartagena-buildings.geojson'), 'utf8'),
    ) as {
      type: string;
      features: Array<{
        properties: { height: number; heightKnown: boolean };
        geometry: { coordinates: number[][][] };
      }>;
    };
    const localRaw = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, 'cartagena-local.json'), 'utf8'),
    ) as {
      buildings: Array<[number, number, number[]]>;
    };
    const zonesRaw = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, 'cartagena-zones.geojson'), 'utf8'),
    ) as {
      features: Array<{ properties: { id: string; zoneCategory: string } }>;
    };
    const attrRaw = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, 'attribution.json'), 'utf8'),
    ) as { text: string; license: string };

    expect(buildingsRaw.features.length).toBe(3303);
    expect(
      buildingsRaw.features.filter((f) => f.properties.heightKnown).length,
    ).toBe(858);

    // Cross-check first 20 buildings between MapLibre GeoJSON and Canvas local dataset
    for (let i = 0; i < 20; i++) {
      const geoFeature = buildingsRaw.features[i];
      const localBuilding = localRaw.buildings[i];
      expect(geoFeature).toBeDefined();
      expect(localBuilding).toBeDefined();
      if (!geoFeature || !localBuilding) continue;

      const [expectedLon, expectedLat] = toLonLat(
        localBuilding[2][0] ?? 0,
        localBuilding[2][1] ?? 0,
      );
      const firstCoord = geoFeature.geometry.coordinates[0]?.[0];
      expect(firstCoord).toBeDefined();
      if (!firstCoord) continue;

      expect(Math.abs((firstCoord[0] ?? 0) - expectedLon)).toBeLessThan(1e-5);
      expect(Math.abs((firstCoord[1] ?? 0) - expectedLat)).toBeLessThan(1e-5);
    }

    // Reto 2 territorial categories present
    const categories = new Set(zonesRaw.features.map((f) => f.properties.zoneCategory));
    expect(categories.has('playa')).toBe(true);
    expect(categories.has('canal')).toBe(true);
    expect(categories.has('zona_turistica')).toBe(true);

    // OSM attribution intact
    expect(attrRaw.text).toContain('OpenStreetMap contributors');
    expect(attrRaw.license).toBe('ODbL');
  });
});
