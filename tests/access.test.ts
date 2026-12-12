import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  setDoc,
  updateDoc,
  terminate,
  serverTimestamp,
  collection,
  getDocs,
} from 'firebase/firestore';
import { expect, it } from 'vitest';
import { seedRole, token } from './firebaseFixture';

it.runIf(process.env.FIRESTORE_EMULATOR_HOST)(
  'impide acceso sin perfil activo, suplantación y escalada de rol',
  async () => {
    const port = Number(process.env.FIRESTORE_EMULATOR_HOST!.split(':')[1]);
    const uid = 'citizen-' + crypto.randomUUID();
    const clients = [
      undefined,
      token(uid, false),
      token(uid),
      token(uid, true, 'github.com'),
      token(uid, true, 'anonymous'),
    ].map((mockUserToken, i) => {
      const app = initializeApp({ projectId: 'demo-trazaplast' }, 'access-' + i);
      const db = getFirestore(app);
      connectFirestoreEmulator(db, '127.0.0.1', port, { mockUserToken });
      return db;
    });
    const [guest, unverified, citizen, github, anon] = clients;
    const profile = {
      uid,
      email: uid + '@example.test',
      active: true,
      role: 'CIUDADANO',
      displayName: 'Test',
      createdAt: serverTimestamp(),
    };
    const denied = (action: Promise<unknown>) =>
      expect(action).rejects.toMatchObject({ code: 'permission-denied' });
    try {
      for (const db of [guest!, unverified!, anon!]) {
        await denied(getDoc(doc(db, 'users', uid)));
        await denied(setDoc(doc(db, 'users', uid), profile));
        await denied(getDocs(collection(db, 'reports')));
        await denied(getDocs(collection(db, 'lots')));
      }
      await denied(getDocs(collection(guest!, 'publicPassports')));
      await denied(getDoc(doc(guest!, 'publicPassports', 'invalid')));
      await getDoc(doc(guest!, 'publicPassports', 'trzp-pub-' + 'b'.repeat(32)));
      for (const role of ['ADMINISTRADOR', 'GESTOR', 'COMPRADOR', 'RECUPERADOR'])
        await denied(setDoc(doc(citizen!, 'users', uid), { ...profile, role }));
      await setDoc(doc(citizen!, 'users', uid), profile);
      expect((await getDoc(doc(github!, 'users', uid))).data()?.role).toBe('CIUDADANO');
      await denied(updateDoc(doc(citizen!, 'users', uid), { role: 'GESTOR' }));
      await denied(getDocs(collection(citizen!, 'lots')));
      await denied(setDoc(doc(citizen!, 'reports', uid), { reportedByUid: 'other' }));
      await setDoc(doc(citizen!, 'reports', uid), { reportedByUid: uid });
      await seedRole(uid, 'CIUDADANO', false);
      await denied(setDoc(doc(citizen!, 'reports', uid + 'another'), { reportedByUid: uid }));
    } finally {
      await Promise.all(
        clients.map(async (db) => {
          await terminate(db);
          await deleteApp(db.app);
        }),
      );
    }
  },
  30000,
);
