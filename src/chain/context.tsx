import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getFirebaseServices } from '@/services/firebase/firebaseConfig';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { Entry, Person, Data } from './model';
type Snapshot = { rows: Entry[]; p: Person; demo: boolean };
type Store = Snapshot & {
  error: string;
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
  });
  if (!res.ok) throw Error((await res.json()).error || 'Servicio no disponible');
  return res;
}
export function ChainProvider({ children }: { children: ReactNode }) {
  const { authProfile } = useDemoRepository();
  const uid = authProfile?.uid || '',
    role = authProfile?.role || '';
  const org = authProfile?.orgId || '';
  const [snapshot, set] = useState<Snapshot>();
  const [error, err] = useState('');
  const reload = useCallback(async () => {
    if (!uid) {
      set(undefined);
      return;
    }
    try {
      const next: Snapshot = await (await api()).json();
      if (
        next.p.uid !== uid ||
        next.p.role !== role ||
        next.p.org !== org ||
        next.demo !== (import.meta.env.MODE === 'demo')
      )
        throw Error();
      set(next);
      err('');
    } catch {
      set(undefined);
      err('No se pudo consultar la API de trazabilidad. Revisa la conexión y la sesión.');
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
