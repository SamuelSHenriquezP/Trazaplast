import { expect, it, vi } from 'vitest';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, applyActionCode, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, terminate, getDoc, doc } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import * as config from '@/services/firebase/firebaseConfig';
import {
  registerWithFirebase,
  loginWithFirebase,
  logoutFromFirebase,
  subscribeFirebaseAuth,
  type AuthUserProfile,
} from '@/services/firebase/authService';
import { seedRole } from './firebaseFixture';

const enabled =
  process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099' &&
  /^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? '');
it.runIf(enabled)(
  'requiere verificar el correo, crea el perfil mínimo y revoca la sesión al suspenderlo',
  async () => {
    const app = initializeApp(
      {
        projectId: 'demo-trazaplast',
        apiKey: 'fake-key',
        authDomain: 'demo-trazaplast.firebaseapp.com',
      },
      'session',
    );
    const auth = getAuth(app),
      db = getFirestore(app);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(
      db,
      '127.0.0.1',
      Number(process.env.FIRESTORE_EMULATOR_HOST!.split(':')[1]),
    );
    const spy = vi
      .spyOn(config, 'getFirebaseServices')
      .mockReturnValue({ app, auth, db, storage: getStorage(app) });
    const state: { profile: AuthUserProfile | null } = { profile: null };
    const stop = subscribeFirebaseAuth((p) => (state.profile = p));
    try {
      const email = 'user-' + crypto.randomUUID() + '@example.test';
      const input = { email, password: crypto.randomUUID(), displayName: 'Vecina' };
      await registerWithFirebase(input);
      expect(auth.currentUser).toBeNull();
      expect(await loginWithFirebase(input)).toBe(false);
      expect(state.profile).toBeNull();
      const codes = await (
        await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-trazaplast/oobCodes')
      ).json();
      const code = codes.oobCodes.filter((c: { email: string }) => c.email === email).at(-1);
      await applyActionCode(auth, code.oobCode);
      expect(await loginWithFirebase(input)).toBe(true);
      await vi.waitFor(() => expect(state.profile?.role).toBe('CIUDADANO'));
      const uid = auth.currentUser!.uid;
      expect((await getDoc(doc(db, 'users', uid))).data()?.active).toBe(true);
      await logoutFromFirebase();
      await vi.waitFor(() => expect(state.profile).toBeNull());
      await loginWithFirebase(input);
      await vi.waitFor(() => expect(state.profile?.uid).toBe(uid));
      await seedRole(uid, 'CIUDADANO', false);
      await vi.waitFor(() => expect(auth.currentUser).toBeNull());
      expect(state.profile).toBeNull();
    } finally {
      stop();
      spy.mockRestore();
      await terminate(db);
      await deleteApp(app);
    }
  },
  20000,
);
