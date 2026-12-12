import {
  createUserWithEmailAndPassword,
  GithubAuthProvider,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import type { UserRole } from '@/types/domain';
import { getFirebaseServices } from './firebaseConfig';

export interface AuthUserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  orgId?: string;
  organizationName: string;
  badgeText: string;
}

const ROLE_BADGE: Record<UserRole, string> = {
  GENERADOR: 'Generador',
  ALIADO: 'Aliado',
  CIUDADANO: 'Ciudadanía activa · Cartagena',
  RECUPERADOR: 'Recuperador territorial',
  GESTOR: 'Gestor ambiental autorizado',
  COMPRADOR: 'Comprador industrial',
  ADMINISTRADOR: 'Administración y auditoría',
};

function services() {
  const fb = getFirebaseServices();
  if (!fb) throw Error('Firebase no disponible');
  return fb;
}

export async function registerWithFirebase(params: {
  email: string;
  password: string;
  displayName: string;
}) {
  const { auth } = services();
  const { user } = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  try {
    await updateProfile(user, { displayName: params.displayName.trim() });
    await sendEmailVerification(user);
  } finally {
    await signOut(auth);
  }
}

async function completeLogin(user: User) {
  const { auth } = services();
  if (!user.email || !user.emailVerified) {
    try {
      if (!user.email) throw Error('email-required');
      await sendEmailVerification(user);
      return false;
    } finally {
      await signOut(auth);
    }
  }
  try {
    await ensureProfile(user);
    return true;
  } catch (error) {
    await signOut(auth);
    throw error;
  }
}

export async function loginWithFirebase(params: { email: string; password: string }) {
  const { user } = await signInWithEmailAndPassword(
    services().auth,
    params.email.trim(),
    params.password,
  );
  return completeLogin(user);
}

export async function loginWithGithub() {
  const provider = new GithubAuthProvider();
  provider.addScope('user:email');
  const { user } = await signInWithPopup(services().auth, provider);
  return completeLogin(user);
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(services().auth, email.trim());
}

export async function logoutFromFirebase() {
  await signOut(services().auth);
}

function ensureProfile(user: User) {
  const { db } = services();
  const ref = doc(db, 'users', user.uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) {
      if (snap.data().active !== true || !Object.hasOwn(ROLE_BADGE, snap.data().role))
        throw Error('inactive');
      return;
    }
    tx.set(ref, {
      uid: user.uid,
      role: 'CIUDADANO',
      active: true,
      email: user.email,
      displayName: (user.displayName || user.email || 'Usuario').slice(0, 120),
      createdAt: serverTimestamp(),
    });
  });
}

export function subscribeFirebaseAuth(callback: (profile: AuthUserProfile | null) => void) {
  const { auth, db } = services();
  let stopProfile: (() => void) | undefined;
  let generation = 0;
  let currentUid: string | undefined;
  const stopAuth = onIdTokenChanged(auth, (user) => {
    stopProfile?.();
    const session = ++generation;
    if (currentUid && currentUid !== user?.uid) callback(null);
    currentUid = user?.uid;
    if (!user || user.isAnonymous || !user.emailVerified || !user.email) {
      callback(null);
      return;
    }
    const valid = () => session === generation && auth.currentUser?.uid === user.uid;
    stopProfile = onSnapshot(
      doc(db, 'users', user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (!valid() || snap.metadata.hasPendingWrites) return;
        if (snap.metadata.fromCache) {
          callback(null);
          return;
        }
        const data = snap.data();
        if (
          !data ||
          data.active !== true ||
          data.uid !== user.uid ||
          !Object.hasOwn(ROLE_BADGE, data.role)
        ) {
          callback(null);
          if (data) void signOut(auth);
          return;
        }
        const role = data.role as UserRole;
        callback({
          uid: user.uid,
          email: user.email!,
          role,
          displayName: data.displayName || user.displayName || 'Usuario',
          orgId: data.orgId,
          organizationName: data.organizationName || 'Independiente',
          badgeText: ROLE_BADGE[role],
        });
      },
      () => {
        if (valid()) {
          callback(null);
          void signOut(auth);
        }
      },
    );
  });
  return () => {
    generation++;
    stopProfile?.();
    stopAuth();
  };
}
