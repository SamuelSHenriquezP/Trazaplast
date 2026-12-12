import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { getFirebaseServices } from '@/services/firebase/firebaseConfig';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { Entry, Person, Data, CollectionAlert } from './model';
type Snapshot = { rows: Entry[]; p: Person; demo: boolean; alerts?: CollectionAlert[] };
type Store = Snapshot & {
  error: string;
  loading: boolean;
  reload: () => Promise<void>;
  save: (kind: string, parent: string | null, data: Data) => Promise<void>;
};
const Context = createContext<Store | null>(null);
export const useChain = () => useContext(Context)!;
export async function api(file = '', body?: string) {
  const user = getFirebaseServices()?.auth.currentUser;
  if (!user) throw Error('Vuelve a iniciar sesión');
  const res = await fetch('/api/chain' + file, {
    headers: {
      Authorization: 'Bearer ' + (await user.getIdToken()),
      'Content-Type': 'application/json',
    },
    method: body ? 'POST' : 'GET',
    body,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw Error(payload?.error || 'El servicio de operaciones no está disponible.');
  }
  return res;
}
export function ChainProvider({ children }: { children: ReactNode }) {
  const { authProfile } = useDemoRepository();
  const uid = authProfile?.uid || '',
    role = authProfile?.role || '';
  const org = authProfile?.orgId || '';
  const [snapshot, set] = useState<Snapshot>();
  const [error, err] = useState('');
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const reload = useCallback(async () => {
    const current = ++request.current;
    if (!uid) {
      set(undefined);
      err('');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const next: Snapshot = await (await api()).json();
      if (current !== request.current) return;
      if (
        !Array.isArray(next.rows) ||
        next.p.uid !== uid ||
        next.p.role !== role ||
        next.p.org !== org ||
        next.demo !== (import.meta.env.MODE === 'demo')
      )
        throw Error();
      set(next);
      err('');
    } catch {
      if (current !== request.current) return;
      set(undefined);
      err('Las operaciones no están disponibles en este momento.');
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [uid, role, org]);
  useEffect(() => {
    void reload();
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [reload]);
  const data =
    snapshot?.p.uid === uid && snapshot?.p.role === role && snapshot.p.org === org
      ? snapshot
      : { rows: [], p: { uid, role, org: '' }, demo: import.meta.env.MODE === 'demo' };
  return (
    <Context.Provider
      value={{
        ...data,
        error,
        loading,
        reload,
        save: async (kind, parent, data) => {
          await api('', JSON.stringify({ kind, parent, data }));
          await reload();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
