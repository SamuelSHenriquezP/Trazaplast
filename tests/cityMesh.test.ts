import { it, expect } from 'vitest';
import { cityMesh } from '@/features/public/cityMesh';

it('construye triángulos finitos con huecos, segmentos repetidos y torres', () => {
  const mesh = cityMesh({
    bounds: [0, 0, 100, 100], count: 1, known: 1,
    land: [[[0, 0, 100, 0, 100, 100, 0, 100], [[10, 10, 10, 20, 20, 20, 20, 10]]]],
    parks: [], water: [],
    roads: [[1, [0, 25, 0, 25, 90, 25]]],
    buildings: [[62, 1, [30, 30, 38, 30, 38, 38, 30, 38]]],
  });
  expect(mesh.length % 18).toBe(0);
  expect(mesh.every(Number.isFinite)).toBe(true);
  expect(mesh.filter((n, i) => i % 6 === 2 && n === 62).length).toBeGreaterThanOrEqual(6);
  let area = 0;
  for (let i = 0; i < mesh.length; i += 18) {
    if (mesh[i + 2] || mesh[i + 8] || mesh[i + 14]) continue;
    const x = mesh[i]!, y = mesh[i + 1]!;
    area += Math.abs((mesh[i + 6]! - x) * (mesh[i + 13]! - y) - (mesh[i + 12]! - x) * (mesh[i + 7]! - y)) / 2;
  }
  expect(area).toBe(9900);
});
