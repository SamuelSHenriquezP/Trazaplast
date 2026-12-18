export const roles = [
  'CIUDADANO',
  'GENERADOR',
  'RECUPERADOR',
  'GESTOR',
  'COMPRADOR',
  'ALIADO',
  'ADMINISTRADOR',
];
export const admin = 'ADMINISTRADOR',
  supply = roles.slice(1, 4),
  staff = roles.slice(2, 4),
  buyer = ['COMPRADOR'],
  env = [...staff, 'ALIADO'],
  trade = [...supply, ...buyer],
  team = roles.slice(1);
export const permissions: Record<string, string[]> = {
  organizacion: roles,
  validar: [admin],
  fuente: supply,
  verificar: [admin],
  requisito: buyer,
  jornada: env,
  cierre: staff,
  lote: supply,
  oferta: supply,
  revision: buyer,
  rechazo: buyer,
  acuerdo: buyer,
  despacho: supply,
  recepcion: buyer,
  transformacion: buyer,
  costo: team,
  factura: team,
  pago: team,
  acopio: ['GESTOR'],
  producto_acopio: ['GESTOR'],
  pedido_acopio: buyer,
  respuesta_acopio: ['GESTOR'],
};
export const modules: Record<string, [string, string[]]> = {
  dashboard: ['Resumen', roles],
  mapa: ['Mapa 3D', roles],
  organizaciones: ['Organizaciones', roles],
  fuentes: ['Fuentes', supply],
  reportes: ['Cámara y reportes', roles],
  lotes: ['Lotes y QR', trade],
  compradores: ['Compradores', trade],
  mercado: ['Mercado y acopio', roles],
  compatibilidad: ['Compatibilidad', supply],
  entregas: ['Ofertas y entregas', trade],
  jornadas: ['Jornadas', env],
  finanzas: ['Finanzas', team],
  impacto: ['Impacto e informes', team],
  pasaporte: ['Pasaporte QR', roles.slice(2, 5)],
};
export const allowed = (list: string[] | undefined, role: string) =>
  !!list && (role === admin || list.includes(role));
export type Data = Record<string, string>;
export type Entry = {
  id: string;
  kind: string;
  parent: string | null;
  actor: string;
  at: string;
  data: Data;
  readers: string[];
  org: string;
};
export type Person = { uid: string; role: string; org: string };
export const CHAMBACU = { lat: 10.4266, lon: -75.5401 };
export const ALERT_ROLES = ['RECUPERADOR', 'GESTOR', 'COMPRADOR', admin];
export type CollectionAlert = {
  id: string;
  title?: string;
  material: string;
  coords: { lat: number; lon: number };
  risk: boolean;
  demo: boolean;
};
export function inspectedMaterial(report: { reportedByUid?: string; photoConsent?: boolean }, inspection?: {
  ownerUid?: string;
  provider?: string;
  consentAccepted?: boolean;
  originalOutput?: {
    imageQuality?: string;
    findings?: { category: string }[];
    suggestedMaterial?: string;
  };
}) {
  const result = inspection?.originalOutput;
  if (!report.reportedByUid || report.reportedByUid !== inspection?.ownerUid ||
    report.photoConsent !== true || inspection.provider !== 'gemini' || inspection.consentAccepted !== true ||
    !result || !['adecuada', 'parcial'].includes(result.imageQuality ?? '') ||
    !result.findings?.some((item) => item.category === 'plastico')) return null;
  return result.suggestedMaterial?.trim().slice(0, 120) || null;
}
export function directionsTo({ lat, lon }: { lat: number; lon: number }) {
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(lat + ',' + lon);
}
export const materials = ['PET', 'PEAD', 'PEBD', 'PP', 'PVC', 'Otros', 'Desconocido'];
export const contracts = [
  'Sin acuerdo conocido',
  'Acuerdo vigente con otro operador',
  'Acuerdo vigente con una organización de recicladores',
  'Material disponible fuera del acuerdo',
  'Pendiente de verificación',
];
const logistics = ['Recogida', 'Entrega', 'Ambas'];
const place = { zone: 'Zona de servicio', lat: 'Latitud|lat', lng: 'Longitud|lng' };
export const classification = {
  material: materials,
  color: ['Transparente', 'Verde', 'Azul', 'Blanco', 'Mixto', 'Otro', 'Desconocido'],
  form: ['Botella', 'Envase', 'Película', 'Rígido', 'Compactado', 'Escama', 'Otro', 'Desconocido'],
  condition: [
    'Limpio y separado',
    'Contaminación superficial',
    'Húmedo',
    'Mezclado',
    'Degradado',
    'Residuos orgánicos',
    'No evaluado',
  ],
};
const evidence = { proof: 'Documento o referencia verificable' },
  weighing = {
    gross: 'Peso bruto (kg)|kg',
    tare: 'Tara (kg)|n',
    method: 'Báscula y procedimiento',
  },
  difference = {
    reason: 'Motivo de diferencia o rechazo?',
    destination: 'Destino del rechazo y soporte?',
  };
export const fields: Record<string, Record<string, string | string[]>> = {
  acopio: { name: 'Centro de acopio', ...place },
  producto_acopio: {
    material: materials,
    form: classification.form,
    kg: 'Cantidad disponible (kg)|kg',
    price: 'Precio por kg en COP|n',
  },
  pedido_acopio: { kg: 'Cantidad solicitada (kg)|kg' },
  respuesta_acopio: { decision: ['Aceptado', 'Rechazado'] },
  organizacion: {
    name: 'Nombre o razón social',
    identity: 'Identificación',
    type: ['Individual', 'Organización de recicladores', 'Empresa', 'Institución', 'Otro'],
    role: roles.slice(1, 6),
    formal: [
      'Sin determinar',
      'Formalización declarada',
      'En proceso',
      'No formalizado según declaración',
    ],
    source: 'Fuente de la declaración',
    date: 'Fecha|date',
    members: 'Miembros reportados|n',
    materials: 'Materiales',
    ...place,
    capacity: 'Capacidad logística',
    vehicles: 'Vehículos',
    eca: 'Estación de clasificación (ECA)?',
    contact: 'Contacto',
    ...evidence,
  },
  validar: { decision: ['Aprobada', 'Rechazada'], ...evidence },
  fuente: {
    name: 'Nombre',
    type: ['Hotel', 'Restaurante', 'Comercio', 'Empresa', 'Industria', 'Residencial'],
    address: 'Dirección',
    contact: 'Contacto',
    ...place,
    material: materials,
    estimate: 'Peso estimado (kg)|kg',
    frequency: 'Frecuencia',
    separation: 'Separación',
    storage: 'Almacenamiento',
    contract: contracts,
    expiry: 'Vencimiento del acuerdo?|date',
  },
  verificar: {
    contract: contracts,
    available: ['Disponible', 'Restringido'],
    authority: 'Persona autorizada',
    until: 'Verificación válida hasta|date',
    operator: 'UID del recuperador o gestor asignado?',
    ...evidence,
  },
  requisito: {
    name: 'Comprador',
    ...place,
    material: materials,
    color: classification.color,
    form: classification.form,
    condition: classification.condition,
    max: 'Contaminación máxima (%)?|pct',
    min: 'Mínimo (kg)|kg',
    frequency: 'Periodicidad',
    logistics,
    price: 'Cotización por kg (COP)?|kg',
    until: 'Vigente hasta|date',
  },
  jornada: {
    name: 'Nombre',
    type: ['Playa', 'Caño', 'Punto crítico', 'Zona de acumulación'],
    ...place,
    sponsor: 'Patrocinador',
    executor: 'UID del ejecutor',
    date: 'Fecha|date',
    budget: 'Presupuesto (COP)|n',
    report: 'Referencia al reporte ciudadano?',
  },
  cierre: {
    participants: 'Participantes|kg',
    paid: 'Personas remuneradas|n',
    before: 'Foto inicial|file',
    after: 'Foto final|file',
    recovered: 'Total recuperado (kg)|kg',
    ...classification,
    sorted: 'Potencial total clasificado (kg)|n',
    fractions: 'Desglose adicional?',
    rejected: 'Rechazo (kg)|n',
    destination: 'Destino del rechazo y soporte?',
    special: 'Residuos especiales, tratamiento y destino',
    ...evidence,
  },
  lote: {
    estimate: 'Estimación previa (kg)?|kg',
    ...classification,
    ...weighing,
    recovered: 'Recuperado (kg)|kg',
    sorted: 'Clasificado (kg)|kg',
    contamination: 'Contaminación (%)?|pct',
    logistics,
    until: 'Disponible hasta|date',
    photo: 'Foto del material|file',
    confirm: ['Confirmo la clasificación manual'],
    ...evidence,
  },
  oferta: {
    request: 'Requerimiento',
    price: 'Propuesta por kg (COP)|kg',
    terms: 'Condiciones y logística',
  },
  revision: { reason: 'Cambios solicitados' },
  rechazo: { reason: 'Motivo de rechazo' },
  acuerdo: {
    price: 'Precio acordado por kg (COP)|kg',
    operator: 'UID del responsable logístico',
    date: 'Fecha de recogida|date',
    ...evidence,
  },
  despacho: { ...weighing, ...difference, ...evidence },
  recepcion: {
    ...weighing,
    accepted: 'Aceptado (kg)|n',
    rejected: 'Rechazado (kg)|n',
    ...difference,
    ...evidence,
  },
  transformacion: { kg: 'Transformado (kg)|kg', destination: 'Planta y proceso', ...evidence },
  costo: {
    category: [
      'Recuperación',
      'Transporte',
      'Clasificación',
      'Almacenamiento',
      'Logística',
      'Otro',
    ],
    amount: 'Costo (COP)|kg',
    ...evidence,
  },
  factura: { amount: 'Facturado (COP)|kg', ...evidence },
  pago: { amount: 'Cobrado (COP)|kg', ...evidence },
};
export const labels: Data = {
  role: 'Rol solicitado',
  type: 'Tipo',
  formal: 'Formalización declarada',
  decision: 'Dictamen',
  material: 'Polímero',
  contract: 'Acuerdo',
  available: 'Disponibilidad',
  color: 'Color',
  form: 'Presentación',
  condition: 'Condición',
  logistics: 'Logística',
  confirm: 'Validación',
  category: 'Categoría',
  request: 'Requerimiento',
};
export const titles: Data = {
  acopio: 'Centro de acopio',
  producto_acopio: 'Material ofrecido',
  pedido_acopio: 'Pedido',
  respuesta_acopio: 'Respuesta del centro',
  organizacion: 'Vinculación',
  validar: 'Validación',
  fuente: 'Fuente',
  verificar: 'Verificación',
  requisito: 'Requerimiento',
  jornada: 'Jornada',
  cierre: 'Balance ambiental',
  lote: 'Lote',
  oferta: 'Oferta',
  revision: 'Solicitar revisión',
  rechazo: 'Rechazo',
  acuerdo: 'Acuerdo',
  despacho: 'Despacho',
  recepcion: 'Recepción',
  transformacion: 'Transformación',
  costo: 'Costo',
  factura: 'Factura',
  pago: 'Pago',
};
export const net = (d: Data) => +(Number(d.gross) - Number(d.tare)).toFixed(3);
export const today = () => new Date(Date.now() - 18000000).toISOString().slice(0, 10);
export function match(l: Data, b: Data, day = today()) {
  const missing: string[] = [],
    fail: string[] = [],
    terms: string[] = [];
  for (const key of ['material', 'color', 'form', 'condition']) {
    const v = l[key],
      options = b[key]?.split(',');
    if (!v || ['Desconocido', 'No evaluado'].includes(v) || !options?.[0])
      missing.push(labels[key]!);
    else if (!options.includes(v)) fail.push(labels[key] + ' fuera de especificación');
  }
  if (!(net(l) > 0) || !Number(b.min)) missing.push('Peso mínimo o neto');
  else if (net(l) < Number(b.min)) terms.push('Consolidar hasta ' + b.min + ' kg');
  if (b.max) {
    if (!l.contamination) missing.push('Contaminación');
    else if (Number(l.contamination) > Number(b.max))
      fail.push('Supera el límite de contaminación');
  }
  if (!l.until || !b.until) missing.push('Vigencia');
  else if (l.until < day || b.until < day) fail.push('Vigencia vencida');
  for (const key of ['zone', 'logistics']) {
    if (!l[key] || !b[key]) missing.push(key === 'zone' ? 'Zona' : 'Logística');
    else if (l[key] !== b[key] && (key === 'zone' || ![l[key], b[key]].includes('Ambas')))
      terms.push(key === 'zone' ? 'Acordar traslado entre zonas' : 'Acordar recogida o entrega');
  }
  return {
    status: fail.length
      ? 'No compatible'
      : missing.length
        ? 'Información insuficiente'
        : terms.length
          ? 'Compatible con condiciones'
          : 'Compatible',
    ok: !fail.length && !missing.length,
    reasons: [...fail, ...missing.map((x) => 'Falta ' + x), ...terms],
  };
}

export const last = (rows: Entry[], id: string, kind?: string) =>
  rows.filter((e) => e.parent === id && (!kind || e.kind === kind)).at(-1);
export const value = (d: Data | undefined, key: string) => Number(d?.[key] || 0);
export function marketStock(rows: Entry[], product: Entry) {
  const reserved = rows
    .filter((e) => e.kind === 'pedido_acopio' && e.parent === product.id)
    .filter((e) => last(rows, e.id, 'respuesta_acopio')?.data.decision !== 'Rechazado')
    .reduce((sum, order) => sum + value(order.data, 'kg'), 0);
  return Math.max(0, +(value(product.data, 'kg') - reserved).toFixed(3));
}
export function ledger(rows: Entry[], root: Entry) {
  const events = rows.filter((e) => e.parent === root.id);
  const sum = (k: string) =>
    events.filter((e) => e.kind === k).reduce((n, e) => n + value(e.data, 'amount'), 0);
  const received = last(rows, root.id, 'recepcion')?.data;
  const closed = last(rows, root.id, 'cierre')?.data;
  const cost = sum('costo'),
    paid = sum('pago'),
    invoice = sum('factura');
  return {
    cost,
    paid,
    invoice,
    pending: invoice - paid,
    margin: paid - cost,
    accepted: value(received, 'accepted'),
    received: received ? net(received) : 0,
    rejected: value(received || closed, 'rejected'),
    potential: value(closed, 'sorted'),
    managed: closed
      ? value(closed, 'recovered')
      : root.kind === 'lote' && root.data.line === 'Comercial'
        ? net(root.data)
        : 0,
    transformed: value(last(rows, root.id, 'transformacion')?.data, 'kg'),
    sale: value(received, 'accepted') * value(last(rows, root.id, 'acuerdo')?.data, 'price'),
  };
}
// Se conserva el orden de llegada para que last() siga tomando el evento más reciente.
export function groupEvents(rows: Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const row of rows) {
    if (!row.parent) continue;
    const group = groups.get(row.parent);
    if (group) group.push(row);
    else groups.set(row.parent, [row]);
  }
  return groups;
}

export function summary(rows: Entry[], roots: Entry[]) {
  const events = groupEvents(rows);
  const totals = {
    cost: 0,
    paid: 0,
    invoice: 0,
    pending: 0,
    margin: 0,
    accepted: 0,
    received: 0,
    rejected: 0,
    potential: 0,
    managed: 0,
    transformed: 0,
    sale: 0,
  };
  for (const root of roots) {
    const one = ledger(events.get(root.id) ?? [], root);
    for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += one[k];
  }
  return totals;
}
export function check(valid: unknown, message: string): asserts valid {
  if (!valid) throw new Error(message);
}
export function actions(rows: Entry[], r: Entry) {
  const stage = rows
    .filter((e) => e.parent === r.id && !['costo', 'pago', 'factura', 'lote'].includes(e.kind))
    .at(-1)?.kind;
  switch (r.kind) {
    case 'organizacion':
      return stage ? [] : ['validar'];
    case 'fuente':
      return ['verificar', 'lote'];
    case 'jornada':
      return stage ? ['lote'] : ['cierre'];
    case 'lote':
      switch (stage) {
        case 'oferta':
          return ['revision', 'rechazo', 'acuerdo'];
        case 'acuerdo':
          return ['despacho'];
        case 'despacho':
          return ['recepcion'];
        case 'recepcion':
          return ['transformacion'];
        case 'transformacion':
          return [];
        default:
          return ['oferta'];
      }
    default:
      return [];
  }
}
export function owns(r: Entry, p: Person) {
  return r.actor === p.uid || !!(r.org && r.org === p.org);
}
export function authorize(rows: Entry[], p: Person, r: Entry, k: string) {
  if (!allowed(permissions[k], p.role)) return false;
  if (['verificar', 'validar'].includes(k)) return p.role === admin && actions(rows, r).includes(k);
  if (['factura', 'pago', 'costo'].includes(k))
    return ['lote', 'jornada'].includes(r.kind) && owns(r, p);
  if (!actions(rows, r).includes(k)) return false;
  if (['acuerdo', 'revision', 'rechazo', 'recepcion', 'transformacion'].includes(k)) {
    const request = rows.find((e) => e.id === last(rows, r.id, 'oferta')?.data.request);
    return !!request && owns(request, p) && !owns(r, p);
  }
  if (k === 'despacho') return last(rows, r.id, 'acuerdo')?.data.operator === p.uid;
  if (r.kind === 'jornada') return r.data.executor === p.uid;
  if (r.kind === 'fuente')
    return owns(r, p) || last(rows, r.id, 'verificar')?.data.operator === p.uid;
  return owns(r, p);
}
export function fractions(d: Data) {
  return d.fractions
    ? d.fractions.split(' / ').map((v) => {
        const [material, condition, kg] = v.split(' · ');
        return { material, condition, kg };
      })
    : [];
}
export function create(
  rows: Entry[],
  p: Person,
  kind: string,
  parent: string | null,
  input: Data,
  now = new Date(),
): Entry {
  check(Object.hasOwn(fields, kind) && allowed(permissions[kind], p.role), 'Rol sin permiso');
  const data: Data = {};
  for (const [key, f] of Object.entries(fields[kind]!)) {
    const v = input[key]?.trim();
    if (!v && typeof f === 'string' && f.includes('?')) continue;
    const msg = 'Verifica ' + (labels[key] || String(f).split('|')[0]);
    check(v && v.length <= 500, msg);
    if (Array.isArray(f)) {
      const opts =
        kind === 'requisito' && ['color', 'form', 'condition'].includes(key) ? v.split(',') : [v];
      check(
        opts.every((x) => f.includes(x)),
        msg,
      );
    } else {
      const t = f.split('|')[1];
      if (t === 'date')
        check(
          /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v + 'T00:00Z').toISOString().startsWith(v),
          msg,
        );
      else if (t === 'file') check(/^[a-f0-9-]{36}$/.test(v), msg);
      else if (t) {
        const n = Number(v);
        check(
          Number.isFinite(n) &&
            Math.abs(n) <= 1e12 &&
            (t === 'lat'
              ? Math.abs(n) <= 90
              : t === 'lng'
                ? Math.abs(n) <= 180
                : n >= 0 &&
                  Number(n.toFixed(3)) === n &&
                  (t !== 'pct' || n <= 100) &&
                  (t !== 'kg' || n > 0)),
          msg,
        );
      }
    }
    data[key] = v;
  }
  const day = new Date(+now - 18000000).toISOString().slice(0, 10);
  check(!data.until || data.until >= day, 'Vigencia vencida');
  if (data.gross) check(net(data) > 0, 'La tara debe ser inferior al peso bruto');
  const readers = new Set([p.uid]);
  const r = rows.find((x) => x.id === parent);
  if (['organizacion', 'fuente', 'requisito', 'jornada', 'acopio'].includes(kind)) {
    check(parent === null, 'Registro inicial inválido');
    if (kind === 'acopio') {
      const lat = value(data, 'lat'), lon = value(data, 'lng');
      check(lat >= 10.35 && lat <= 10.46 && lon >= -75.62 && lon <= -75.48, 'Ubica el centro dentro del área del mapa de Cartagena');
    }
  } else if (kind === 'producto_acopio') {
    check(r?.kind === 'acopio' && (p.role === admin || owns(r, p)), 'Centro de acopio no autorizado');
    check(Number.isSafeInteger(value(data, 'price')) && value(data, 'price') > 0, 'El precio debe ser positivo en COP');
    readers.add(r.actor);
  } else if (kind === 'pedido_acopio') {
    check(r?.kind === 'producto_acopio', 'Material no disponible');
    const center = rows.find((e) => e.kind === 'acopio' && e.id === r.parent);
    check(center && (p.role === admin || !owns(center, p)), 'Centro de acopio no disponible');
    check(value(data, 'kg') <= marketStock(rows, r), 'La cantidad supera la disponibilidad');
    Object.assign(data, { price: r.data.price, material: r.data.material, center: center.id });
    readers.add(center.actor);
  } else if (kind === 'respuesta_acopio') {
    check(r?.kind === 'pedido_acopio', 'Pedido no disponible');
    const center = rows.find((e) => e.kind === 'acopio' && e.id === r.data.center);
    check(center && (p.role === admin || owns(center, p)), 'Centro de acopio no autorizado');
    check(!last(rows, r.id, 'respuesta_acopio'), 'El pedido ya fue respondido');
    readers.add(r.actor);
    readers.add(center.actor);
  } else {
    check(r && authorize(rows, p, r, kind), 'Estado o responsable incorrecto');
    readers.add(r.actor);
    const prev = (k: string) => last(rows, r.id, k)?.data;
    const numbers = ledger(rows, r);
    if (kind === 'verificar' && data.available === 'Disponible')
      check(
        [contracts[0], contracts[3]].includes(data.contract),
        'El acuerdo restringe este material',
      );
    if (kind === 'cierre') {
      const parts = fractions(data);
      check(
        parts.every(
          (f) =>
            materials.includes(f.material!) &&
            classification.condition.includes(f.condition!) &&
            Number(f.kg) > 0,
        ) && parts.reduce((n, f) => n + Number(f.kg), 0) <= Number(data.sorted),
        'Revisa el desglose por polímero y condición',
      );
      check(
        value(data, 'paid') <= value(data, 'participants') &&
          Number.isInteger(+data.paid!) &&
          Number.isInteger(+data.participants!),
        'Revisa los participantes',
      );
      check(
        Math.abs(+data.sorted! + +data.rejected! - +data.recovered!) < 0.0001 &&
          (!+data.rejected! || data.destination),
        'El balance y el destino deben estar documentados',
      );
    }
    if (kind === 'lote') {
      const a = prev('verificar');
      if (r.kind === 'fuente')
        check(
          a &&
            a.available === 'Disponible' &&
            a.until! >= day &&
            [contracts[0], contracts[3]].includes(a.contract) &&
            r.data.material === data.material,
          'Se requiere disponibilidad verificada para este material',
        );
      else {
        const c = prev('cierre');
        check(c, 'Falta cerrar la jornada');
        const parts = fractions(c);
        const available =
          parts
            .filter((x) => x.material === data.material && x.condition === data.condition)
            .reduce((n, x) => n + Number(x.kg), 0) +
          (c.material === data.material && c.condition === data.condition
            ? Number(c.sorted) - parts.reduce((n, x) => n + Number(x.kg), 0)
            : 0);
        const used = rows
          .filter(
            (e) =>
              e.parent === parent &&
              e.kind === 'lote' &&
              e.data.material === data.material &&
              e.data.condition === data.condition,
          )
          .reduce((n, e) => n + net(e.data), 0);
        check(
          used + net(data) <= available + 0.00001,
          'Supera el balance clasificado de la jornada',
        );
      }
      check(
        net(data) <= +data.sorted! && +data.sorted! <= +data.recovered!,
        'Revisa neto, clasificado y recuperado',
      );
      Object.assign(data, {
        line: r.kind === 'fuente' ? 'Comercial' : 'Ambiental',
        origin: r.data.type,
        zone: r.data.zone,
        lat: r.data.lat,
        lng: r.data.lng,
      });
    }
    if (
      (kind === 'oferta' || kind === 'acuerdo' || kind === 'despacho') &&
      r.data.line === 'Comercial'
    ) {
      const a = last(rows, r.parent!, 'verificar')?.data;
      check(
        a &&
          a.available === 'Disponible' &&
          a.until! >= day &&
          [contracts[0], contracts[3]].includes(a.contract),
        'Disponibilidad contractual vencida o restringida',
      );
    }
    if (kind === 'oferta') {
      const req = rows.find((e) => e.id === data.request && e.kind === 'requisito');
      check(
        req && !owns(req, p) && match(r.data, req.data, day).ok,
        'Comprador o compatibilidad inválidos',
      );
      readers.add(req.actor);
    }
    if (kind === 'acuerdo') {
      const req = rows.find((e) => e.id === prev('oferta')?.request)!;
      check(
        match(r.data, req.data, day).ok &&
          data.date! >= day &&
          data.price === prev('oferta')?.price,
        'Revisa precio, fecha y vigencia de la oferta',
      );
      readers.add(data.operator!);
    }
    if (kind === 'despacho') check(r.data.until! >= day, 'La disponibilidad del lote venció');
    if (kind === 'despacho' || kind === 'recepcion') {
      const dispatched = kind === 'despacho' ? net(r.data) : net(prev('despacho')!);
      if (kind === 'recepcion')
        check(
          Math.abs(+data.accepted! + +data.rejected! - net(data)) < 0.0001,
          'Aceptado y rechazado deben sumar lo recibido',
        );
      if (dispatched !== net(data) || value(data, 'rejected'))
        check(data.reason && data.destination, 'Documenta la diferencia y su destino');
    }
    if (kind === 'transformacion') check(+data.kg! <= numbers.accepted, 'Supera el peso aceptado');
    if (kind === 'factura' && r.kind === 'lote')
      check(numbers.invoice + +data.amount! <= numbers.sale, 'Supera la venta aceptada');
    if (kind === 'pago') check(+data.amount! <= numbers.pending, 'Supera el saldo facturado');
  }
  if (data.executor) readers.add(data.executor);
  if (data.operator) readers.add(data.operator);
  return {
    id: crypto.randomUUID(),
    parent,
    actor: p.uid,
    org: p.org,
    kind,
    data,
    at: now.toISOString(),
    readers: [...readers],
  };
}
