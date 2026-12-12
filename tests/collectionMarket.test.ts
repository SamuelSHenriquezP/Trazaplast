import { CHAMBACU, create, inspectedMaterial, marketStock, type Entry, type Person } from '@/chain/model';

const center: Person = { uid: 'center', role: 'GESTOR', org: 'collection' };
const buyer: Person = { uid: 'buyer', role: 'COMPRADOR', org: 'company' };
const admin: Person = { uid: 'admin', role: 'ADMINISTRADOR', org: '' };
const collector: Person = { uid: 'collector', role: 'RECUPERADOR', org: '' };

test('las alertas verifican autor, consentimiento y detección de plástico en la inspección de Vision', () => {
  const report = { reportedByUid: 'citizen', photoConsent: true, aiMaterial: 'PP' };
  const originalOutput = { suggestedMaterial: 'PET', imageQuality: 'adecuada', findings: [{ category: 'plastico' }] };
  const inspection = { ownerUid: 'citizen', provider: 'gemini', consentAccepted: true, originalOutput };
  expect(inspectedMaterial(report, inspection)).toBe('PET');
  expect(inspectedMaterial(report)).toBeNull();
  expect(inspectedMaterial(report, { ...inspection, ownerUid: 'other' })).toBeNull();
  expect(inspectedMaterial(report, { ...inspection, consentAccepted: false })).toBeNull();
  expect(inspectedMaterial(report, { ...inspection, originalOutput: { ...originalOutput, findings: [] } })).toBeNull();
  expect(inspectedMaterial(report, { ...inspection, originalOutput: { ...originalOutput, imageQuality: 'insuficiente' } })).toBeNull();
});

function catalog() {
  const rows: Entry[] = [];
  const location = create(rows, center, 'acopio', null, {
    name: 'Acopio de Chambacú', zone: 'Chambacú', lat: String(CHAMBACU.lat), lng: String(CHAMBACU.lon),
  });
  rows.push(location);
  const product = create(rows, center, 'producto_acopio', location.id, {
    material: 'PET', form: 'Botella', kg: '100', price: '1500',
  });
  rows.push(product);
  return { rows, location, product };
}

test('reserva sin sobreventa y entrega el pedido al centro', () => {
  const { rows, product, location } = catalog();
  const order = create(rows, buyer, 'pedido_acopio', product.id, { kg: '60', price: '1' });
  rows.push(order);
  expect(order.data).toMatchObject({ price: '1500', material: 'PET', center: location.id });
  expect(order.readers).toEqual(['buyer', 'center']);
  expect(marketStock(rows, product)).toBe(40);
  expect(() => create(rows, buyer, 'pedido_acopio', product.id, { kg: '41' })).toThrow();
  const answer = create(rows, center, 'respuesta_acopio', order.id, { decision: 'Aceptado' });
  rows.push(answer);
  expect(answer.readers).toContain(buyer.uid);
  expect(marketStock(rows, product)).toBe(40);
  expect(() => create(rows, center, 'respuesta_acopio', order.id, { decision: 'Rechazado' })).toThrow();
});

test('solo el centro responsable o el administrador responde y el rechazo libera existencias', () => {
  const { rows, product } = catalog();
  expect(() => create(rows, collector, 'pedido_acopio', product.id, { kg: '20' })).toThrow();
  const order = create(rows, buyer, 'pedido_acopio', product.id, { kg: '20' });
  rows.push(order);
  expect(() => create(rows, { ...center, uid: 'otro', org: 'otro' }, 'respuesta_acopio', order.id, { decision: 'Aceptado' })).toThrow();
  const answer = create(rows, admin, 'respuesta_acopio', order.id, { decision: 'Rechazado' });
  rows.push(answer);
  expect(answer.actor).toBe(admin.uid);
  expect(marketStock(rows, product)).toBe(100);
});
