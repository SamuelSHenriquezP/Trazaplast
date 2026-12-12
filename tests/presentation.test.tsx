import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ChainProvider, useChain } from '@/chain/context';
import { create } from '@/chain/model';
import { DemoRepositoryProvider, useDemoRepository } from '@/services/repository/DemoRepository';
import { getFirebaseServices } from '@/services/firebase/firebaseConfig';
import { collectionRoute } from '@/features/map/collectionRoute';
import type { MapMarkerItem } from '@/types/domain';

vi.mock('@/presentation', () => ({ isPresentation: true }));

afterEach(() => vi.unstubAllGlobals());

it('ubica el reporte elegido y abre la ruta desde el Centro Histórico al acopio de Chambacú', () => {
  const pickup: MapMarkerItem = {
    id: 'photo', entityKind: 'report', sourceId: 'photo', sectorId: 'centro-historico',
    coords: { lat: 10.422245, lon: -75.550057 }, title: 'Recolección', shortLabel: 'PET',
    status: 'pendiente', zoneCategory: 'zona_turistica', subtitle: '', description: '', isDemo: true,
  };
  const center: MapMarkerItem = {
    ...pickup, id: 'center', sourceId: 'center', entityKind: 'collection',
    title: 'Cartagena Amigable', shortLabel: 'Chambacú', coords: { lat: 10.4266, lon: -75.5401 },
  };
  const markers = [center, pickup];
  const route = collectionRoute(markers, pickup.id)!;
  const query = new URL(route.directions).searchParams;
  expect(query.get('origin')).toBe('10.422245,-75.550057');
  expect(query.get('destination')).toBe('10.4266,-75.5401');
  expect(collectionRoute(markers, center.id)).toBeNull();
  expect(collectionRoute([pickup], pickup.id)).toBeNull();
});

function wrapper({ children }: { children: ReactNode }) {
  return <DemoRepositoryProvider><ChainProvider>{children}</ChainProvider></DemoRepositoryProvider>;
}

it('abre la presentación sin cuenta, completa un pedido local y lo descarta al volver a entrar', async () => {
  const gestor = { uid: 'demo-gestor', role: 'GESTOR', org: '' };
  const center = create([], gestor, 'acopio', null, {
    name: 'Acopio de ejemplo', zone: 'Chambacú', lat: '10.4266', lng: '-75.5401',
  });
  const product = create([center], gestor, 'producto_acopio', center.id, {
    material: 'PET', form: 'Botella', kg: '10', price: '1500',
  });
  vi.stubGlobal('__JURY_SEED__', [center, product]);
  const network = vi.fn();
  vi.stubGlobal('fetch', network);
  const useDemo = () => ({ chain: useChain(), repo: useDemoRepository() });
  const { result, unmount } = renderHook(useDemo, { wrapper });
  expect(result.current.repo.authProfile).toBeNull();
  expect(result.current.repo.isFirebaseLive).toBe(false);
  expect(getFirebaseServices()).toBeNull();
  expect(result.current.chain.p.role).toBe('ADMINISTRADOR');
  expect(result.current.chain.alerts).toHaveLength(1);
  act(() => result.current.repo.setRole('COMPRADOR'));
  await act(() => result.current.chain.save('pedido_acopio', product.id, { kg: '2' }));
  expect(result.current.chain.rows[1]?.data.availableKg).toBe('8');
  act(() => result.current.repo.setRole('GESTOR'));
  const order = result.current.chain.rows.at(-1)!;
  await act(() => result.current.chain.save('respuesta_acopio', order.id, { decision: 'Aceptado' }));
  expect(result.current.chain.rows.at(-1)?.data.decision).toBe('Aceptado');
  unmount();
  const next = renderHook(useDemo, { wrapper });
  expect(next.result.current.chain.rows).toHaveLength(2);
  expect(next.result.current.chain.p.role).toBe('ADMINISTRADOR');
  expect(network).not.toHaveBeenCalled();
});
