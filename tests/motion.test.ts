import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { cameraMs, useReducedMotion } from '@/lib/motion';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('actualiza la cámara y la interfaz al cambiar la preferencia sin recargar', () => {
  const preference = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', (query: string) => {
    expect(query).toBe('(prefers-reduced-motion: reduce)');
    return preference;
  });
  const { result, unmount } = renderHook(useReducedMotion);
  expect(result.current).toBe(false);
  expect(cameraMs(800)).toBe(800);

  for (const reduce of [true, false]) {
    act(() => {
      preference.matches = reduce;
      preference.dispatchEvent(new Event('change'));
    });
    expect(result.current).toBe(reduce);
    expect(cameraMs(800)).toBe(reduce ? 0 : 800);
  }
  unmount();
});
