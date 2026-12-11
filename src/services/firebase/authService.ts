import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { UserRole } from '@/types/domain';
import { getFirebaseServices } from './firebaseConfig';

export interface AuthUserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  organizationName: string;
  badgeText: string;
}

const ROLE_BADGE: Record<UserRole, string> = {
  CIUDADANO: 'Ciudadanía activa · Cartagena',
  RECUPERADOR: 'Recuperador territorial',
  GESTOR: 'Gestor ambiental autorizado',
  COMPRADOR: 'Comprador industrial',
  ADMINISTRADOR: 'Administración y auditoría',
};

export async function registerWithFirebase(params: {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
  organizationName: string;
}): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      'Firebase no está configurado en .env. Agrega las credenciales VITE_FIREBASE_* para habilitar registro real.',
    );
  }

  const cred = await createUserWithEmailAndPassword(
    services.auth,
    params.email.trim(),
    params.password,
  );
  await updateProfile(cred.user, { displayName: params.displayName.trim() });

  const profile: AuthUserProfile = {
    uid: cred.user.uid,
    email: cred.user.email ?? params.email.trim(),
    displayName: params.displayName.trim(),
    role: params.role,
    organizationName: params.organizationName.trim() || 'Independiente · Cartagena',
    badgeText: ROLE_BADGE[params.role],
  };

  await setDoc(doc(services.db, 'users', cred.user.uid), {
    ...profile,
    createdAt: serverTimestamp(),
  });

  return profile;
}

export async function loginWithFirebase(params: {
  email: string;
  password: string;
}): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      'Firebase no está configurado en .env. Agrega las credenciales VITE_FIREBASE_* para iniciar sesión.',
    );
  }

  const cred = await signInWithEmailAndPassword(
    services.auth,
    params.email.trim(),
    params.password,
  );
  return loadUserProfile(cred.user);
}

export async function logoutFromFirebase(): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

export async function loadUserProfile(user: User): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  if (services) {
    const snap = await getDoc(doc(services.db, 'users', user.uid));
    if (snap.exists()) {
      const data = snap.data() as Partial<AuthUserProfile>;
      const role = data.role ?? 'RECUPERADOR';
      return {
        uid: user.uid,
        email: user.email ?? data.email ?? '',
        displayName: data.displayName ?? user.displayName ?? user.email ?? 'Usuario',
        role,
        organizationName: data.organizationName ?? 'Cartagena de Indias',
        badgeText: data.badgeText ?? ROLE_BADGE[role],
      };
    }
  }
  return {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName ?? user.email ?? 'Usuario',
    role: 'RECUPERADOR',
    organizationName: 'Cartagena de Indias',
    badgeText: ROLE_BADGE.RECUPERADOR,
  };
}

export function subscribeFirebaseAuth(
  callback: (profile: AuthUserProfile | null) => void,
): () => void {
  const services = getFirebaseServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, (user) => {
    if (!user) {
      callback(null);
      return;
    }
    void loadUserProfile(user).then(callback).catch(() => callback(null));
  });
}
