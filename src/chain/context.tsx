import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { getFirebaseServices } from '@/services/firebase/firebaseConfig';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import { ALERT_ROLES, type Entry, type Person, type Data, type CollectionAlert } from './model';
import { isPresentation } from '@/presentation';
import { appendPresentationEvent, initialPresentationRows, presentationEvidence, presentationRows } from './presentation';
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
  if (isPresentation) return presentationEvidence(file);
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
  return isPresentation ? <JuryProvider>{children}</JuryProvider> : <ConnectedProvider>{children}</ConnectedProvider>;
}

function JuryProvider({ children }: { children: ReactNode }) {
  const { currentRole, reports } = useDemoRepository();
  const [events, setEvents] = useState(initialPresentationRows);
  const latest = useRef(events);
  const p = { uid: 'demo-' + currentRole.toLowerCase(), role: currentRole, org: '' };
  const alerts: CollectionAlert[] = ALERT_ROLES.includes(currentRole) ? reports.map((report) => ({
    id: report.id, title: report.title, coords: report.coords, material: report.aiMaterial || report.declaredMaterial,
    risk: report.mapStatus === 'urgente_riesgo', demo: true,
  })) : [];
  const reload = useCallback(async () => setEvents(latest.current), []);
  const save: Store['save'] = async (kind, parent, data) => {
    latest.current = appendPresentationEvent(latest.current, p, kind, parent, data);
    setEvents(latest.current);
  };
  return (
    <Context.Provider value={{ rows: presentationRows(events), demo: true, alerts, p, save, reload, error: '', loading: false }}>
      {children}
    </Context.Provider>
  );
}

function ConnectedProvider({ children }: { children: ReactNode }) {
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
