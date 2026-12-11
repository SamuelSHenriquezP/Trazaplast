import { useEffect, useState } from 'react';
import type { TerritorialZone } from '@/types/domain';

export interface OsmAttribution {
  text: string;
  license: string;
  url: string;
  buildingCount: number;
  knownHeightCount: number;
}

export interface LocalCartagenaDataset {
  land: Array<[number[], number[][]]>;
  buildings: Array<[number, number, number[]]>;
  roads: Array<[number, number[]]>;
  parks: Array<[number, number[]]>;
  water: Array<[number, number[]]>;
  bounds: [number, number, number, number];
  count: number;
  known: number;
}

interface GeoJsonFeature<P> {
  type: 'Feature';
  id?: string | number;
  properties: P;
  geometry: unknown;
}

interface GeoJsonCollection<P> {
  type: 'FeatureCollection';
  features: Array<GeoJsonFeature<P>>;
}

export function useCartagenaGeoData() {
  const [zones, setZones] = useState<TerritorialZone[]>([]);
  const [attribution, setAttribution] = useState<OsmAttribution>({
    text: '© OpenStreetMap contributors · alturas estimadas cuando faltan datos',
    license: 'ODbL',
    url: 'https://www.openstreetmap.org/copyright',
    buildingCount: 3303,
    knownHeightCount: 858,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [zonesRes, attrRes] = await Promise.all([
          fetch('/data/cartagena-zones.geojson'),
          fetch('/data/attribution.json'),
        ]);
        if (!active) return;

        if (zonesRes.ok) {
          const collection =
            (await zonesRes.json()) as GeoJsonCollection<TerritorialZone>;
          setZones(collection.features.map((f) => f.properties));
        }
        if (attrRes.ok) {
          const attr = (await attrRes.json()) as OsmAttribution;
          setAttribution(attr);
        }
      } catch {
        // Keep safe defaults if fetch is interrupted
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  return { zones, attribution, loading };
}
