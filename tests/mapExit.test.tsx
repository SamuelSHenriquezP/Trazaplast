import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { MapExit, usePageZoomed } from '@/features/map/MapExit';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function MapView() {
  const zoomed = usePageZoomed();
  return (
    <>
      <header><MapExit /></header>
      <div data-testid="map" inert={zoomed} />
    </>
  );
}

function openMap() {
  render(
    <MemoryRouter initialEntries={['/mapa']}>
      <Routes>
        <Route path="/mapa" element={<MapView />} />
        <Route path="/dashboard" element={<p>Inicio</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

it('al ampliar la página, libera los gestos y mantiene Salir en la zona visible', () => {
  const viewport = Object.assign(new EventTarget(), { scale: 1, offsetTop: 0, offsetLeft: 0 });
  vi.stubGlobal('visualViewport', viewport);
  openMap();
  const exit = () => screen.getByRole('link', { name: /Salir del mapa/ });
  const map = screen.getByTestId('map');
  expect(exit().closest('header')).toBeTruthy();
  expect(map.hasAttribute('inert')).toBe(false);
  viewport.scale = 3;
  act(() => { viewport.dispatchEvent(new Event('resize')); });
  expect(map.hasAttribute('inert')).toBe(true);
  expect(exit().parentElement).toBe(document.body);
  viewport.offsetLeft = 50;
  viewport.offsetTop = 220;
  act(() => { viewport.dispatchEvent(new Event('scroll')); });
  expect(exit().style.transform.replaceAll(' ', '')).toContain('translate(50px,220px)');
  viewport.scale = 1;
  act(() => { viewport.dispatchEvent(new Event('resize')); });
  expect(map.hasAttribute('inert')).toBe(false);
  expect(exit().closest('header')).toBeTruthy();
  viewport.scale = 5;
  act(() => { viewport.dispatchEvent(new Event('resize')); });
  fireEvent.click(exit());
  expect(screen.getByText('Inicio')).toBeTruthy();
});

it('permite salir desde un enlace directo aunque falte VisualViewport', () => {
  vi.stubGlobal('visualViewport', undefined);
  openMap();
  fireEvent.click(screen.getByRole('link', { name: /Salir del mapa/ }));
  expect(screen.getByText('Inicio')).toBeTruthy();
});
