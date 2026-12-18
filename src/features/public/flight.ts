import type { CameraPose } from '@/features/map/mapController';
import type { StagePadding } from '@/features/map/mapConstants';

export type FlightFrame = CameraPose & { padding: StagePadding };

export function mixFrame(a: FlightFrame, b: FlightFrame, t: number): FlightFrame {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const mix = (start: number, end: number) => start + (end - start) * t;
  return {
    center: [mix(a.center[0], b.center[0]), mix(a.center[1], b.center[1])],
    zoom: mix(a.zoom, b.zoom),
    pitch: mix(a.pitch, b.pitch),
    bearing: mix(a.bearing, b.bearing),
    padding: {
      left: mix(a.padding.left, b.padding.left),
      right: mix(a.padding.right, b.padding.right),
      top: mix(a.padding.top, b.padding.top),
      bottom: mix(a.padding.bottom, b.padding.bottom),
    },
  };
}

export function smoothStep(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export interface FlightStop {
  id: string;
  y: number;
  frame: FlightFrame;
}

/** El encuadre depende de la posición de lectura, también al retroceder. */
export function sampleFlight(stops: FlightStop[], scroll: number, reduced: boolean) {
  const first = stops[0]!;
  if (scroll <= first.y) return first;
  for (let i = 1; i < stops.length; i++) {
    const start = stops[i - 1]!;
    const end = stops[i]!;
    if (scroll > end.y) continue;
    const t = (scroll - start.y) / Math.max(1, end.y - start.y);
    const nearest = t < .5 ? start : end;
    if (reduced) return nearest;
    return { ...nearest, frame: mixFrame(start.frame, end.frame, smoothStep(t)) };
  }
  return stops[stops.length - 1]!;
}

/** Dos filtros en serie suavizan los saltos de la rueda sin reiniciar la velocidad. */
export class FlightCamera {
  private lead: FlightFrame;
  private current: FlightFrame;

  constructor(frame: FlightFrame) {
    this.lead = this.current = frame;
  }

  advance(target: FlightFrame, elapsed: number, response = 76) {
    const t = 1 - Math.exp(-Math.min(elapsed, 80) / response);
    this.lead = mixFrame(this.lead, target, t);
    this.current = mixFrame(this.current, this.lead, t);
    return this.current;
  }
}
