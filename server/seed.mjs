import { roles, create, today, CHAMBACU } from '../src/chain/model.ts';
import fs from 'node:fs/promises';
const person = (i) => ({ uid: 'demo-' + roles[i].toLowerCase(), role: roles[i], org: '' });
export async function seed(store) {
  const rows = [];
  const photo = async (tx) => {
    const id = crypto.randomUUID();
    tx.photo(id, await fs.readFile(new URL('./demo.jpg', import.meta.url)));
    return id;
  };
  await store.transaction(async (tx) => {
    const add = async (i, kind, data, parent = null) => {
      const e = create(rows, person(i), kind, parent, data);
      tx.insert(e);
      rows.push(e);
      return e.id;
    };
    const place = { zone: 'Bocagrande', lat: '10.404', lng: '-75.552' };
    const quality = {
      material: 'PET',
      color: 'Transparente',
      form: 'Botella',
      condition: 'Limpio y separado',
    };
    const terms = { until: '2099-01-01', logistics: 'Recogida' };
    const proof = 'Soporte simulado DEMO-01';
    const date = today();
    const org = await add(2, 'organizacion', {
      name: 'Red Caribe · Demo',
      identity: 'DEMO-02',
      role: roles[2],
      type: 'Organización de recicladores',
      formal: 'Sin determinar',
      source: 'Entrevista simulada',
      members: '8',
      materials: 'PET',
      capacity: 'Recogida',
      vehicles: 'Camión',
      eca: 'Estación demostrativa',
      contact: 'Simulado',
      date,
      proof,
      ...place,
      lat: '10.41',
    });
    await add(6, 'validar', { decision: 'Aprobada', proof }, org);
    const source = await add(1, 'fuente', {
      ...place,
      name: 'Hotel Bahía · Demo',
      type: 'Hotel',
      address: 'Dirección simulada',
      contact: 'Simulado',
      material: 'PET',
      estimate: '120',
      frequency: 'Semanal',
      separation: 'En origen',
      storage: 'Cubierto',
      contract: 'Sin acuerdo conocido',
    });
    await add(
      6,
      'verificar',
      {
        contract: 'Sin acuerdo conocido',
        available: 'Disponible',
        authority: 'Administración simulada',
        until: terms.until,
        operator: person(2).uid,
        proof,
      },
      source,
    );
    const request = await add(4, 'requisito', {
      ...place,
      ...quality,
      ...terms,
      lng: '-75.54',
      name: 'Industria Caribe · Demo',
      min: '80',
      frequency: 'Semanal',
      price: '1000',
    });
    const scale = { gross: '102', tare: '2', method: 'Báscula de demostración', proof };
    const lot = {
      ...quality,
      ...scale,
      ...terms,
      confirm: 'Confirmo la clasificación manual',
      photo: await photo(tx),
      recovered: '100',
      sorted: '100',
    };
    const id = await add(2, 'lote', lot, source);
    await add(2, 'oferta', { request, price: '1000', terms: 'Recogida en origen' }, id);
    await add(4, 'acuerdo', { price: '1000', operator: person(3).uid, date, proof }, id);
    await add(3, 'despacho', scale, id);
    await add(
      4,
      'recepcion',
      {
        ...scale,
        gross: '97',
        accepted: '95',
        rejected: '0',
        reason: 'Diferencia entre básculas de 5 kg',
        destination: 'Diferencia de pesaje registrada en acta DEMO-01',
      },
      id,
    );
    for (const [category, amount] of [
      ['Recuperación', '25000'],
      ['Transporte', '15000'],
      ['Clasificación', '10000'],
    ])
      await add(2, 'costo', { category, amount, proof }, id);
    await add(2, 'factura', { amount: '95000', proof }, id);
    await add(2, 'pago', { amount: '95000', proof }, id);
    const beach = await add(5, 'jornada', {
      ...place,
      lat: '10.396',
      name: 'Limpieza de playa · Demo',
      type: 'Playa',
      sponsor: 'Aliado demo',
      executor: person(3).uid,
      date,
      budget: '200000',
    });
    await add(
      3,
      'cierre',
      {
        ...quality,
        participants: '10',
        paid: '4',
        before: await photo(tx),
        after: await photo(tx),
        recovered: '100',
        sorted: '30',
        rejected: '70',
        destination: '70 kg a disposición final · acta simulada DEMO-02',
        special: 'Sin residuos especiales',
        proof,
      },
      beach,
    );
    await add(
      3,
      'lote',
      { ...lot, gross: '32', recovered: '30', sorted: '30', photo: await photo(tx) },
      beach,
    );
  });
}
export async function seedMarketplace(store) {
  await store.transaction(async (tx) => {
    const rows = await tx.load();
    if (rows.some((row) => row.kind === 'acopio')) return;
    const operator = person(3);
    const center = create(rows, operator, 'acopio', null, {
      name: 'Acopio de Chambacú · Demostración',
      zone: 'Chambacú',
      lat: String(CHAMBACU.lat),
      lng: String(CHAMBACU.lon),
    });
    tx.insert(center);
    rows.push(center);
    for (const item of [
      { material: 'PET', form: 'Botella', kg: '120', price: '1500' },
      { material: 'PEAD', form: 'Envase', kg: '60', price: '2100' },
      { material: 'PP', form: 'Rígido', kg: '35', price: '1350' },
    ]) tx.insert(create(rows, operator, 'producto_acopio', center.id, item));
  });
}
if (process.argv[1]?.endsWith('seed.mjs')) {
  for (const i of roles.keys()) {
    const { uid, role } = person(i);
    const email = role.toLowerCase() + '@demo.test';
    const headers = { authorization: 'Bearer owner', 'content-type': 'application/json' };
    const r = await fetch(
      'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          localId: uid,
          email,
          emailVerified: true,
          password: 'DemoLocal2026!',
        }),
      },
    );
    const result = await r.json();
    if (
      (!r.ok || result.error) &&
      !['EMAIL_EXISTS', 'DUPLICATE_LOCAL_ID'].includes(result.error?.message)
    )
      throw Error(JSON.stringify(result));
    const profile = await fetch(
      'http://127.0.0.1:8790/v1/projects/demo-trazaplast/databases/(default)/documents/users/' +
        uid,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            uid: { stringValue: uid },
            role: { stringValue: role },
            active: { booleanValue: true },
            email: { stringValue: email },
            displayName: { stringValue: role + ' · Demo' },
          },
        }),
      },
    );
    if (!profile.ok) throw Error(await profile.text());
  }
}
