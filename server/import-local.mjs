import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { createStore } from './firestore.mjs';

const project = process.env.VITE_FIREBASE_PROJECT_ID;
if (!project || project.startsWith('demo-') || process.env.FIRESTORE_EMULATOR_HOST)
  throw Error('Configura el proyecto de destino real');
const directory = path.join(os.homedir(), '.trazaplastic', project);
await fs.access(path.join(directory, 'pg', 'PG_VERSION'));
const source = new PGlite(path.join(directory, 'pg'));
try {
  const { rows } = await source.query(
    'select id,kind,parent,actor,org,readers,data,at from chain.events order by seq',
  );
  console.log('Eventos locales encontrados:', rows.length);
  if (process.argv.includes('--apply') && rows.length) {
    const store = createStore(project);
    for (const event of rows) {
      if (event.at instanceof Date) event.at = event.at.toISOString();
      const photos = await Promise.all(
        ['before', 'after', 'photo']
          .filter((k) => event.data[k])
          .map(async (k) => {
            const id = event.data[k];
            if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Identificador de evidencia inválido');
            return [id, await fs.readFile(path.join(directory, id))];
          }),
      );
      await store.transaction(async (tx) => {
        const existing = (await tx.load()).find((record) => record.id === event.id);
        if (existing) return;
        for (const [id, bytes] of photos) tx.photo(id, bytes);
        tx.insert(event);
      });
    }
    console.log('Importación terminada. Se conservó el origen local.');
  }
} finally {
  await source.close();
}
