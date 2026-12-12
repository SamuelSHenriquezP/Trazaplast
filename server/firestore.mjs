import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export function createStore(projectId) {
  const app = initializeApp({ projectId });
  const db = getFirestore(app);
  const auth = getAuth(app);
  const events = db.collection('chainEvents');
  const photos = db.collection('chainPhotos');
  const control = db.doc('chainInternal/sequence');
  const ordered = events.orderBy('sequence');
  const entries = (snapshot) =>
    snapshot.docs.map((doc) => {
      const { sequence, ...event } = doc.data();
      return event;
    });
  function putPhoto(tx, id, bytes) {
    // Firestore limits each document to 1 MiB. Keep all parts in the event transaction.
    const size = 600000;
    for (let offset = 0; offset < bytes.length; offset += size) {
      tx.create(photos.doc(id + '-' + offset / size), {
        bytes: bytes.subarray(offset, offset + size),
      });
    }
    tx.create(photos.doc(id), { count: Math.ceil(bytes.length / size) });
  }
  return {
    auth,
    db,
    load: async () => entries(await ordered.get()),
    async read(id) {
      const count = (await photos.doc(id).get()).get('count');
      if (!count) throw Error('Evidencia no encontrada');
      return Buffer.concat(
        (await db.getAll(...Array.from({ length: count }, (_, i) => photos.doc(id + '-' + i)))).map(
          (doc) => doc.get('bytes'),
        ),
      );
    },
    transaction(fn) {
      return db.runTransaction(async (tx) => {
        const state = await tx.get(control);
        let sequence = state.get('sequence') || 0;
        let changed = false;
        const result = await fn({
          load: async () => entries(await tx.get(ordered)),
          profile: async (uid) => {
            if (!/^[-\w]{1,128}$/.test(uid)) return undefined;
            return (await tx.get(db.collection('users').doc(uid))).data();
          },
          insert(event) {
            changed = true;
            tx.create(events.doc(event.id), { ...event, sequence: ++sequence });
          },
          photo: (id, bytes) => putPhoto(tx, id, bytes),
        });
        if (changed) tx.set(control, { sequence });
        return result;
      });
    },
  };
}
