import { expect, it } from 'vitest';
import { FlightCamera, sampleFlight, type FlightStop } from '@/features/public/flight';

const stops: FlightStop[] = [
  { id: 'hero', y: 0, frame: {
    center: [-75.5525, 10.4092], zoom: 14, bearing: -24, pitch: 55,
    padding: { left: 340, right: 24, top: 65, bottom: 88 },
  } },
  { id: 'playa', y: 800, frame: {
    center: [-75.5542, 10.4055], zoom: 15, bearing: -32, pitch: 58,
    padding: { left: 490, right: 24, top: 72, bottom: 72 },
  } },
];
const start = stops[0]!.frame;
const end = stops[1]!.frame;

it('interpola el encuadre sin saltar cuando cambia el capítulo activo', () => {
  const before = sampleFlight(stops, 399, false);
  const after = sampleFlight(stops, 401, false);
  expect(before.id).not.toEqual(after.id);
  expect(after.frame.zoom - before.frame.zoom).toBeLessThan(.005);
  expect(after.frame.padding.left - before.frame.padding.left).toBeLessThan(1);
  expect(sampleFlight(stops, 400, false).frame.bearing).toBe(-28);
  expect(sampleFlight(stops, -1, false).frame).toEqual(start);
  expect(sampleFlight(stops, 1400, false).frame).toEqual(end);
});

it('omite los encuadres intermedios con reducción de movimiento', () => {
  expect(sampleFlight(stops, 340, true).frame).toEqual(start);
  expect(sampleFlight(stops, 550, true).frame).toEqual(end);
});

it('permite invertir el sentido en pleno vuelo y se estabiliza al mismo ritmo a 60 y 120 Hz', () => {
  const run = (hz: number) => {
    const camera = new FlightCamera(start);
    let current = start;
    for (let i = 0; i < hz / 4; i++) current = camera.advance(end, 1000 / hz);
    const turn = current;
    for (let i = 0; i < hz; i++) current = camera.advance(start, 1000 / hz);
    expect(current.zoom).toBeCloseTo(start.zoom, 3);
    return turn.zoom;
  };
  expect(Math.abs(run(60) - run(120))).toBeLessThan(.02);
});
