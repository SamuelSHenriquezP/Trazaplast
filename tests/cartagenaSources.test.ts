import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import type { FeatureCollection } from 'geojson';

function file(url: string): FeatureCollection {
  return JSON.parse(readFileSync(join(process.cwd(), 'public', url), 'utf8'));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('comparte las zonas y conserva cada geometría, altura e identificador de las capas 3D', async () => {
  const request = vi.fn(async (url: string) => Response.json(file(url)));
  vi.stubGlobal('fetch', request);
  const { loadMapSources, loadZones } = await import('@/features/map/cartagenaSources');
  const [zones, [base, shared], [cached]] = await Promise.all([loadZones(), loadMapSources(), loadMapSources()]);
  expect(request).toHaveBeenCalledTimes(6);
  expect(shared).toBe(zones);
  expect(cached).toBe(base);
  expect(zones).toEqual(file('/data/cartagena-zones.geojson'));
  expect(new Set(base.features.map((f) => f.id)).size).toBe(base.features.length);
  for (const name of ['land', 'water', 'parks', 'roads', 'buildings']) {
    const restored = base.features.filter((item) => item.properties?.layer === name)
      .map((item) => {
        const { layer, sourceId, ...properties } = item.properties!;
        return { ...item, id: sourceId, properties };
      });
    expect(restored).toEqual(file('/data/cartagena-' + name + '.geojson').features);
  }
});

it('permite reintentar una carga fallida sin invalidar las zonas ya disponibles', async () => {
  const { loadMapSources } = await import('@/features/map/cartagenaSources');
  const request = vi.fn(async (url: string) => Response.json(file(url)));
  request.mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', request);
  await expect(loadMapSources()).rejects.toThrow('land');
  const [base] = await loadMapSources();
  expect(base.features.filter((f) => f.properties?.layer === 'buildings')).toHaveLength(3303);
  expect(request.mock.calls.filter(([url]) => url.endsWith('zones.geojson'))).toHaveLength(1);
});
