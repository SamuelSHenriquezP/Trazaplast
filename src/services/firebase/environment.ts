import { isPresentation } from '@/presentation';

export const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim(),
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim(),
  messagingSenderId: (
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined
  )?.trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim(),
};

if (import.meta.env.MODE === 'demo')
  Object.assign(firebaseConfig, {
    projectId: 'demo-trazaplast',
    authDomain: 'localhost',
    apiKey: 'test',
    appId: 'demo',
    storageBucket: 'demo-trazaplast.appspot.com',
  });
export function isFirebaseConfigured(): boolean {
  return (
    !isPresentation && import.meta.env.MODE !== 'test' &&
    Boolean(
      firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
    )
  );
}
