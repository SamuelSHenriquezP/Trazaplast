import type { FeatureCollection } from 'geojson';
import type { TerritorialZone } from '@/types/domain';

const layers = ['land', 'water', 'parks', 'roads', 'buildings'] as const;
type BaseLayer = (typeof layers)[number];
type Zones = FeatureCollection<GeoJSON.Geometry, TerritorialZone>;

async function readCollection<T extends FeatureCollection>(name: string): Promise<T> {
  const response = await fetch('/data/cartagena-' + name + '.geojson');
  if (!response.ok) throw new Error('No se pudo cargar la capa ' + name);
  const collection: T = await response.json();
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features))
    throw new Error('Capa de mapa inválida');
  return collection;
}

let zones: Promise<Zones> | undefined;
export function loadZones() {
  return zones ??= readCollection<Zones>('zones').catch((error) => {
    zones = undefined;
    throw error;
  });
}

// Las capas estáticas comparten un índice espacial. Las zonas interactivas se filtran aparte.
async function loadBase(): Promise<FeatureCollection> {
  const files = await Promise.all(layers.map((layer) => readCollection(layer)));
  const features: FeatureCollection['features'] = [];
  for (const [index, file] of files.entries()) {
    for (const feature of file.features) {
      features.push({
        ...feature,
        id: features.length + 1,
        properties: { ...feature.properties, layer: layers[index], sourceId: feature.id },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

let base: Promise<FeatureCollection> | undefined;
export function loadMapSources() {
  base ??= loadBase().catch((error) => {
    base = undefined;
    throw error;
  });
  return Promise.all([base, loadZones()]);
}

export function layerFilter(name: BaseLayer): ['==', ['get', string], BaseLayer] {
  return ['==', ['get', 'layer'], name];
}
