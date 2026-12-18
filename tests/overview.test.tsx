import { within, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Overview } from '@/chain/Overview';
import type { Entry } from '@/chain/model';

afterEach(cleanup);

const entry = (id: string, kind: string, parent: string | null, data: Entry['data']): Entry => ({
  id,
  kind,
  parent,
  data,
  actor: 'test',
  at: '2026-01-12',
  org: '',
  readers: [],
});

it('compara kilos y cobros sin duplicar el lote de jornada', () => {
  const roots = [
    entry('l', 'lote', null, { line: 'Comercial', gross: '102', tare: '2' }),
    entry('j', 'jornada', null, {}),
    entry('a', 'lote', 'j', { line: 'Ambiental', gross: '30', tare: '0' }),
  ];
  const rows = [
    ...roots,
    entry('c', 'cierre', 'j', { recovered: '100', sorted: '30', rejected: '70' }),
    entry('f', 'factura', 'l', { amount: '95000' }),
    entry('p', 'pago', 'l', { amount: '50000' }),
  ];
  const view = (selection: Entry[]) => (
    <MemoryRouter>
      <Overview page="impacto" rows={rows} roots={selection} />
    </MemoryRouter>
  );
  const { rerender, container } = render(view(roots));
  const firstBar = container.querySelector('.flow-track');
  expect(firstBar).toBeTruthy();
  const indicators = within(screen.getByRole('region', { name: 'Indicadores principales' }));
  expect(indicators.getByText('200 kg')).toBeTruthy();
  expect(screen.getByText('Origen del material')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'COP' }));
  expect(screen.getByText('$45.000')).toBeTruthy();
  // La barra se actualiza en su sitio para interpolar los dos segmentos.
  expect(container.querySelector('.flow-track')).toBe(firstBar);
  rerender(view(roots.slice(1)));
  expect(screen.queryByText('$45.000')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Kg' }));
  expect(indicators.getByText('100 kg')).toBeTruthy();
  rerender(view([]));
  expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  for (const bar of container.querySelectorAll<HTMLElement>('.flow-track i')) {
    expect(bar.style.transform).toContain('scaleX(0)');
  }
  expect(screen.getAllByText('0 kg').length).toBeGreaterThan(0);
});
