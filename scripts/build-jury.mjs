import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';
import { seed, seedMarketplace } from '../server/seed.mjs';
import { create } from '../src/chain/model.ts';

const rows = [];
const store = {
  transaction: (fn) => fn({
    load: () => [...rows],
    insert: (row) => rows.push(row),
    photo: () => {},
  }),
};
await seed(store);
await seedMarketplace(store);
const center = rows.find((row) => row.kind === 'acopio');
center.data.name = 'Cartagena Amigable · Chambacú';
const product = rows.find((row) => row.kind === 'producto_acopio' && row.data.material === 'PEAD');
const buyer = { uid: 'demo-comprador', role: 'COMPRADOR', org: '' };
const order = create(rows, buyer, 'pedido_acopio', product.id, { kg: '5' });
order.data.company = 'Industria Caribe · Demo';
rows.push(order);

const outDir = 'dist-jurado';
await build({
  mode: 'jurado',
  envDir: false,
  envPrefix: 'JURY_PUBLIC_',
  define: { __JURY_SEED__: JSON.stringify(rows) },
  build: { outDir },
});
await copyFile('server/demo.jpg', outDir + '/evidencia-demo.jpg');
const file = outDir + '/manifest.webmanifest';
const manifest = JSON.parse(await readFile(file, 'utf8'));
await writeFile(file, JSON.stringify({
  ...manifest, name: 'Trazaplastic · Demo para jurados', short_name: 'Trazaplast Demo', start_url: '/dashboard',
}));
