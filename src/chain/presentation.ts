import { admin, authorize, create, marketStock, roles, type Data, type Entry, type Person } from './model';

declare const __JURY_SEED__: Entry[];

export function initialPresentationRows() {
  return __JURY_SEED__;
}

const photos = new Map<string, Blob>();

export function presentationEvidence(path: string) {
  const id = path.slice(1);
  const photo = photos.get(id);
  if (photo) return new Response(photo);
  if (initialPresentationRows().some((row) => ['photo', 'before', 'after'].some((key) => row.data[key] === id)))
    return fetch('/evidencia-demo.jpg');
  throw Error('Esta evidencia no está disponible en la demostración.');
}

export function presentationRows(rows: Entry[]) {
  return rows.map((row) => row.kind === 'producto_acopio'
    ? { ...row, data: { ...row.data, availableKg: String(marketStock(rows, row)) } }
    : row);
}

export function presentationActor(rows: Entry[], p: Person, root: Entry, kind: string) {
  if (p.role !== admin || authorize(rows, p, root, kind)) return p;
  return roles.map((role) => ({ role, uid: 'demo-' + role.toLowerCase(), org: '' }))
    .find((user) => authorize(rows, user, root, kind)) ?? p;
}

export function appendPresentationEvent(rows: Entry[], p: Person, kind: string, parent: string | null, fields: Data) {
  const data = { ...fields };
  const uploads = new Map<string, Blob>();
  for (const key of ['photo', 'before', 'after']) {
    const file = data[key];
    if (!file) continue;
    if (!file.startsWith('data:image/jpeg;base64,')) throw Error('Usa una fotografía JPEG.');
    const id = crypto.randomUUID();
    const bytes = Uint8Array.from(atob(file.split(',')[1]!), (c) => c.charCodeAt(0));
    uploads.set(id, new Blob([bytes], { type: 'image/jpeg' }));
    data[key] = id;
  }
  const root = rows.find((row) => row.id === parent);
  const actor = root && !kind.endsWith('_acopio') ? presentationActor(rows, p, root, kind) : p;
  const event = create(rows, actor, kind, parent, data);
  if (kind === 'pedido_acopio') event.data.company = 'Industria Caribe · Demo';
  for (const [id, blob] of uploads) photos.set(id, blob);
  return [...rows, event];
}
