import { createServer } from 'node:http';
import { create, roles, owns, admin, check, last, marketStock, ALERT_ROLES, inspectedMaterial } from '../src/chain/model.ts';
import { createStore } from './firestore.mjs';
import { handleVisionHttp } from '../functions/dist/index.js';
const demo = process.argv.includes('--demo');
const project = demo ? 'demo-trazaplast' : process.env.VITE_FIREBASE_PROJECT_ID;
if (!project || !/^[a-z0-9-]+$/.test(project)) throw Error('Proyecto Firebase inválido');
if (demo) {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8790';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
} else if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw Error('Inicia explícitamente con --demo para usar los emuladores');
}
process.env.GCLOUD_PROJECT = project;
const store = createStore(project);
function profile(uid, data) {
  check(data?.active === true && data.uid === uid && roles.includes(data.role), 'Acceso denegado');
  return { uid, role: data.role, org: data.orgId || '' };
}
function visible(rows, p) {
  const canManage = (entry) => p.role === admin || owns(entry, p);
  const centers = new Map(rows.filter((e) => e.kind === 'acopio').map((e) => [e.id, e]));
  const orders = new Map(rows.filter((e) => e.kind === 'pedido_acopio').map((e) => [e.id, e]));
  const canSeeOrder = (order) => {
    const center = centers.get(order.data.center);
    return canManage(order) || Boolean(center && canManage(center));
  };
  const own = new Set(rows.filter((e) => owns(e, p)).map((e) => e.id));
  const shared = new Set(
    rows
      .filter(
        (e) =>
          e.parent &&
          e.readers.includes(p.uid) &&
          !['costo', 'pago', 'factura'].includes(e.kind) &&
          (!['oferta', 'verificar'].includes(e.kind) || last(rows, e.parent, e.kind)?.id === e.id),
      )
      .map((e) => e.parent),
  );
  return rows.flatMap((e) => {
    if (e.kind === 'acopio' || e.kind === 'producto_acopio') {
      const data = e.kind === 'producto_acopio'
        ? { ...e.data, availableKg: String(marketStock(rows, e)) }
        : e.data;
      return [canManage(e) ? { ...e, data } : { ...e, data, actor: '', org: '', readers: [] }];
    }
    if (e.kind === 'pedido_acopio') return canSeeOrder(e) ? [e] : [];
    if (e.kind === 'respuesta_acopio') {
      const order = orders.get(e.parent);
      return order && canSeeOrder(order) ? [e] : [];
    }
    if (p.role === admin) return [e];
    const full = own.has(e.id) || e.readers.includes(p.uid) || own.has(e.parent);
    if (full) return [e];
    const d = e.data;
    if (e.kind === 'requisito' && ['GENERADOR', 'GESTOR', 'RECUPERADOR'].includes(p.role))
      return [
        {
          ...e,
          actor: '',
          org: '',
          readers: [],
          data: { ...d, lat: Number(d.lat).toFixed(2), lng: Number(d.lng).toFixed(2) },
        },
      ];
    if (shared.has(e.id) && ['lote', 'fuente'].includes(e.kind)) {
      const { contact, address, identity, proof, ...data } = d;
      return [
        {
          ...e,
          data: { ...data, lat: Number(d.lat).toFixed(2), lng: Number(d.lng).toFixed(2) },
          readers: [],
        },
      ];
    }
    if (
      shared.has(e.parent) &&
      ['acuerdo', 'despacho', 'recepcion', 'transformacion', 'cierre'].includes(e.kind)
    )
      return [e];
    return [];
  });
}
async function reportAlerts(p) {
  if (!ALERT_ROLES.includes(p.role)) return [];
  const recent = await store.db.collection('reports').orderBy('reportedAt', 'desc').limit(60).get();
  const ids = new Set(recent.docs.map((doc) => doc.get('aiInspectionId'))
    .filter((id) => typeof id === 'string' && /^[a-zA-Z0-9]{20}$/.test(id)));
  const inspections = new Map();
  if (!demo && ids.size) {
    const refs = [...ids].map((id) => store.db.collection('inspections').doc(id));
    const snapshots = await store.db.getAll(...refs, {
      fieldMask: ['ownerUid', 'provider', 'consentAccepted', 'originalOutput'],
    });
    for (const snapshot of snapshots) inspections.set(snapshot.id, snapshot.data());
  }
  const alerts = recent.docs.flatMap((doc) => {
    const data = doc.data();
    const { lat, lon } = data.coords || {};
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 10.35 || lat > 10.46 || lon < -75.62 || lon > -75.48 ||
      ['cerrado', 'recuperacion_registrada'].includes(data.reportStatus)) return [];
    const inspection = inspections.get(data.aiInspectionId);
    const material = demo
      ? [data.aiMaterial, data.declaredMaterial].find((item) => typeof item === 'string' && item.trim())?.slice(0, 100) ?? 'Material por identificar'
      : inspectedMaterial(data, inspection);
    if (!material) return [];
    inspections.delete(data.aiInspectionId);
    return [{
      id: doc.id,
      material,
      coords: { lat: Number(lat.toFixed(3)), lon: Number(lon.toFixed(3)) },
      risk: data.mapStatus === 'urgente_riesgo' || Boolean(inspection?.originalOutput?.riskFlags?.length),
      demo,
    }];
  });
  return alerts.length || !demo
    ? alerts
    : [{ id: 'alerta-demo-chambacu', material: 'Botellas PET', risk: false, demo: true,
        coords: { lat: 10.429, lon: -75.541 } }];
}
const uuid = /^[0-9a-f-]{36}$/;
if (demo) {
  const { seed, seedMarketplace } = await import('./seed.mjs');
  if (!(await store.load()).length) await seed(store);
  await seedMarketplace(store);
}
createServer(async (req, res) => {
  if (req.url === '/api/vision' && !demo) return handleVisionHttp(req, res);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', 'application/json');
  const reply = (x) => res.end(JSON.stringify(x));
  try {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) throw Error('Acceso denegado');
    const claims = await store.auth.verifyIdToken(token, true).catch(() => null);
    check(
      claims?.email_verified &&
        ['github.com', 'password'].includes(claims.firebase.sign_in_provider),
      'Acceso denegado',
    );
    const p = profile(
      claims.uid,
      (await store.db.collection('users').doc(claims.uid).get()).data(),
    );
    if (req.method === 'GET') {
      check(
        req.url === '/api/chain' || /^\/api\/chain\/[a-f0-9-]{36}$/.test(req.url),
        'Ruta inválida',
      );
      const rows = visible(await store.load(), p);
      const file = req.url.split('/').at(-1);
      if (uuid.test(file)) {
        check(
          rows.some((e) => ['before', 'after', 'photo'].some((k) => e.data[k] === file)),
          'Acceso denegado',
        );
        res.setHeader('Content-Type', 'image/jpeg');
        return res.end(await store.read(file));
      }
      return reply({ rows, p, demo, alerts: await reportAlerts(p).catch((error) => {
        console.error('No se pudieron consultar las alertas', error.code ?? error.name);
        return [];
      }) });
    }
    check(
      req.url === '/api/chain' &&
        req.method === 'POST' &&
        req.headers['content-type'] === 'application/json',
      'Solicitud inválida',
    );
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      check(body.length <= 6000000, 'Archivo demasiado grande');
    }
    const { kind, parent, data } = JSON.parse(body);
    const uploads = [];
    for (const key of ['before', 'after', 'photo'])
      if (data[key]) {
        check(data[key].startsWith('data:image/jpeg;base64,'), 'Usa fotografías JPEG');
        const bytes = Buffer.from(data[key].split(',')[1], 'base64');
        check(
          bytes.length < 2100000 &&
            bytes[0] === 255 &&
            bytes[1] === 216 &&
            bytes[2] === 255 &&
            bytes.at(-1) === 217,
          'JPEG inválido o mayor de 2 MB',
        );
        data[key] = crypto.randomUUID();
        uploads.push([data[key], bytes]);
      }
    await store.transaction(async (tx) => {
      const account = await tx.profile(p.uid);
      const actor = profile(p.uid, account);
      const rows = await tx.load();
      const event = create(rows, actor, kind, parent, data);
      if (event.kind === 'pedido_acopio' && actor.org && account.organizationName) {
        event.data.company = account.organizationName;
      }
      if ((event.kind === 'acuerdo' || event.kind === 'verificar') && event.data.operator) {
        const assigned = profile(event.data.operator, await tx.profile(event.data.operator));
        check(
          ['GENERADOR', 'RECUPERADOR', 'GESTOR'].includes(assigned.role),
          'Responsable no habilitado',
        );
      }
      if (event.kind === 'jornada') {
        const assigned = profile(event.data.executor, await tx.profile(event.data.executor));
        check(['RECUPERADOR', 'GESTOR'].includes(assigned.role), 'Ejecutor no habilitado');
      }
      for (const [id, bytes] of uploads)
        if (Object.values(event.data).includes(id)) tx.photo(id, bytes);
      tx.insert(event);
    });
    reply({ ok: true });
  } catch (error) {
    res.statusCode = 403;
    const safe =
      error.stack?.includes('/model.ts:') ||
      error.stack?.includes('\\model.ts:') ||
      [
        'Acceso denegado',
        'Responsable no habilitado',
        'Ejecutor no habilitado',
        'Ruta inválida',
        'Solicitud inválida',
        'Archivo demasiado grande',
        'Usa fotografías JPEG',
        'JPEG inválido o mayor de 2 MB',
      ].includes(error.message);
    if (!safe) console.error(error.name, error.code);
    reply({
      error: safe ? error.message : 'No se pudo registrar. Verifica los datos y la conexión.',
    });
  }
}).listen(Number(process.env.PORT || (demo ? 5186 : 5185)), process.env.HOST || '127.0.0.1', () =>
  console.log('API de trazabilidad', project),
);
