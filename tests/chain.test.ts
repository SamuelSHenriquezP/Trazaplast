import { it, expect } from 'vitest';
import {
  create,
  ledger,
  summary,
  match,
  actions,
  net,
  type Data,
  type Entry,
} from '../src/chain/model';
const at = '2026-12-01T16:00:00Z',
  until = '2027-01-01';
const quality = {
  material: 'PET',
  form: 'Botella',
  color: 'Transparente',
  condition: 'Limpio y separado',
  zone: 'Centro',
  until,
  logistics: 'Recogida',
};
const scale = { gross: '102', tare: '2', method: 'Báscula', proof: 'Acta' };
const lot = {
  ...quality,
  ...scale,
  sorted: '100',
  recovered: '100',
  confirm: 'Confirmo la clasificación manual',
  photo: crypto.randomUUID(),
};
const req = { ...quality, min: '80' };
it('explica incompatibilidades, condiciones y datos incompletos', () => {
  const result = (data: Data) => match(lot, { ...req, ...data }, at.slice(0, 10));
  expect(result({}).status).toBe('Compatible');
  expect(result({ max: '0' }).status).toBe('Información insuficiente');
  expect(result({ min: '120', zone: 'Norte' }).reasons).toHaveLength(2);
  expect(result({ min: '120' }).status).toBe('Compatible con condiciones');
  expect(result({ form: 'Envase' }).status).toBe('No compatible');
  expect(result({ until: '2025-01-01' }).ok).toBe(false);
  expect(net(lot)).toBe(100);
});
function fixture() {
  const rows: Entry[] = [];
  const add = (role: string, k: string, d: Data, r?: Entry) => {
    const e = create(rows, { role, uid: role, org: '' }, k, r?.id || null, d, new Date(at));
    rows.push(e);
    return e;
  };
  return { rows, add };
}
const place = { zone: 'Centro', lat: '10', lng: '-75' };
it('conserva el último evento de cada lote al resumir historiales intercalados', () => {
  const entry = (id: string, parent: string | null, kind: string, data: Data): Entry =>
    ({ id, parent, kind, data, at, actor: 'a', readers: [], org: '' });
  const roots = ['a', 'b', 'c'].map(id => entry(id, null, 'lote', {}));
  const rows = [
    ...roots,
    entry('1', 'a', 'recepcion', { accepted: '14' }),
    entry('2', 'b', 'recepcion', { accepted: '20' }),
    entry('3', 'a', 'recepcion', { accepted: '16' }),
    entry('4', 'otro', 'recepcion', { accepted: '100' }),
  ];
  expect(summary(rows, roots).accepted).toBe(36);
});
it('exige disponibilidad, separa responsables y calcula el ingreso por cobro', () => {
  const { rows, add } = fixture();
  const s = 'RECUPERADOR',
    b = 'COMPRADOR',
    a = 'ADMINISTRADOR';
  const source = add(s, 'fuente', {
    ...place,
    name: 'Hotel',
    type: 'Hotel',
    address: 'Calle',
    contact: 'A',
    material: 'PET',
    estimate: '120',
    frequency: 'Semanal',
    separation: 'Sí',
    storage: 'Bodega',
    contract: 'Pendiente de verificación',
  });
  expect(() => add(s, 'lote', lot, source)).toThrow();
  const verify = {
    contract: 'Acuerdo vigente con otro operador',
    available: 'Disponible',
    authority: 'A',
    until,
    proof: 'Doc',
  };
  expect(() => add(a, 'verificar', verify, source)).toThrow();
  add(a, 'verificar', { ...verify, available: 'Restringido' }, source);
  expect(() => add(s, 'lote', lot, source)).toThrow();
  add(a, 'verificar', { ...verify, contract: 'Material disponible fuera del acuerdo' }, source);
  const root = add(s, 'lote', lot, source);
  const request = add(b, 'requisito', {
    ...req,
    ...place,
    frequency: 'Semanal',
    name: 'Industria',
  }).id;
  add(s, 'oferta', { price: '1000', terms: 'Recogida', request }, root);
  expect(actions(rows, root)).toContain('rechazo');
  add(b, 'acuerdo', { price: '1000', date: '2026-12-02', operator: s, proof: 'Acta' }, root);
  add(s, 'despacho', scale, root);
  const recv = { ...scale, gross: '97', accepted: '95', rejected: '0' };
  expect(() => add(s, 'recepcion', recv, root)).toThrow();
  expect(() => add(b, 'recepcion', recv, root)).toThrow();
  add(b, 'recepcion', { ...recv, reason: 'Diferencia', destination: 'Acta' }, root);
  expect(() =>
    add(b, 'transformacion', { kg: '100', destination: 'Planta', proof: 'Acta' }, root),
  ).toThrow();
  add(s, 'factura', { amount: '95000', proof: 'F1' }, root);
  expect(ledger(rows, root)).toMatchObject({
    sale: 95000,
    paid: 0,
    pending: 95000,
    accepted: 95,
    transformed: 0,
  });
  add(s, 'pago', { amount: '20000', proof: 'P1' }, root);
  expect(ledger(rows, root).margin).toBe(20000);
  expect(() => add(s, 'pago', { amount: '95000', proof: 'P1' }, root)).toThrow();
});
it('impide duplicar el material ambiental y exige balance y destino', () => {
  const { rows, add } = fixture();
  const j = add('ALIADO', 'jornada', {
    ...place,
    name: 'Playa',
    type: 'Playa',
    sponsor: 'A',
    executor: 'GESTOR',
    date: '2026-12-01',
    budget: '0',
  });
  const d = {
    ...quality,
    participants: '3',
    paid: '1',
    before: crypto.randomUUID(),
    after: crypto.randomUUID(),
    recovered: '100',
    sorted: '30',
    rejected: '70',
    special: 'Ninguno',
    proof: 'Acta',
  };
  expect(() => add('GESTOR', 'cierre', d, j)).toThrow();
  add('GESTOR', 'cierre', { ...d, destination: 'Acta de disposición' }, j);
  const partial = { ...lot, gross: '32', sorted: '30', recovered: '30' };
  const l = add('GESTOR', 'lote', partial, j);
  expect(() => add('GESTOR', 'lote', partial, j)).toThrow();
  expect(summary(rows, [j, l])).toMatchObject({
    managed: 100,
    potential: 30,
    rejected: 70,
    accepted: 0,
  });
});
