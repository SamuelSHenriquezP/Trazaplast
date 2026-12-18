import earcut from 'earcut';
import type { LocalCartagenaDataset } from '@/features/map/useCartagenaGeoData';
import { MAP_COLORS as colors } from '@/features/map/mapConstants';

// XYZ en metros locales y RGB. Se triangula una vez y se reutiliza en cada encuadre.
export function cityMesh(data: LocalCartagenaDataset) {
  const output: number[] = [];
  let r = 0, g = 0, b = 0;
  function color(hex: string, light = 1) {
    const n = parseInt(hex.slice(1), 16);
    r = (n >> 16) * light / 255;
    g = ((n >> 8) & 255) * light / 255;
    b = (n & 255) * light / 255;
  }
  function point(x: number, y: number, z: number) {
    output.push(x, y, z, r, g, b);
  }
  function polygon(p: number[], z: number, holes?: number[]) {
    for (const i of earcut(p, holes)) point(p[i * 2]!, p[i * 2 + 1]!, z);
  }
  function line(p: number[], width: number, z: number, loop = false) {
    for (let i = loop ? 0 : 2; i < p.length; i += 2) {
      const j = i ? i - 2 : p.length - 2;
      const x = p[j]!, y = p[j + 1]!, u = p[i]!, v = p[i + 1]!;
      const length = Math.hypot(u - x, v - y);
      if (!length) continue;
      const dx = (y - v) * width / (2 * length);
      const dy = (u - x) * width / (2 * length);
      if (loop) {
        const k = (j + p.length - 2) % p.length;
        const len = Math.hypot(x - p[k]!, y - p[k + 1]!) || 1;
        const ox = (p[k + 1]! - y) * width / (2 * len);
        const oy = (x - p[k]!) * width / (2 * len);
        point(x, y, z); point(x + dx, y + dy, z); point(x + ox, y + oy, z);
        point(x, y, z); point(x - dx, y - dy, z); point(x - ox, y - oy, z);
      }
      point(x + dx, y + dy, z); point(x - dx, y - dy, z); point(u - dx, v - dy, z);
      point(u - dx, v - dy, z); point(u + dx, v + dy, z); point(x + dx, y + dy, z);
    }
  }
  for (const [ring, holes] of data.land) {
    color('#226981'); line(ring, 78, -2, true);
    color('#368a9b'); line(ring, 34, -1, true);
    const p = ring.slice();
    const indices = holes.map(h => {
      const start = p.length / 2;
      p.push(...h);
      return start;
    });
    color(colors.land); polygon(p, 0, indices);
    color(colors.coastFoam); line(ring, 2.4, .1, true);
  }
  for (const [sand, p] of data.parks) {
    color(sand ? colors.beach : colors.park);
    polygon(p, .2);
  }
  color(colors.sea);
  for (const [, p] of data.water) polygon(p, .3);
  const roads = [colors.roadLocal, colors.roadCasing, colors.roadFill];
  for (const [group, p] of data.roads) {
    color(roads[group] ?? colors.roadLocal);
    line(p, [1.8, 4, 7][group] ?? 2, .4 + group * .1);
  }
  for (const [height, , p] of data.buildings) {
    const h = Math.max(2, height);
    const roof = h > 55 ? colors.buildingDark : h > 20 ? colors.buildingMid :
      h > 9 ? colors.buildingLow : colors.buildingColonial;
    color(roof);
    polygon(p, h);
    for (let i = 0; i < p.length; i += 2) {
      const next = (i + 2) % p.length;
      const x = p[i]!, y = p[i + 1]!, u = p[next]!, v = p[next + 1]!;
      const light = Math.abs(u - x) / (Math.hypot(u - x, v - y) || 1);
      color(roof, .57 + light * .26);
      point(x, y, 0); point(u, v, 0); point(u, v, h);
      point(u, v, h); point(x, y, h); point(x, y, 0);
    }
  }
  return new Float32Array(output);
}
