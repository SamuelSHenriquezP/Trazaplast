import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/lib/motion';
import { animate, useMotionValue } from 'motion/react';
import { DURATION, EASE_EDITORIAL } from '@/lib/motion';

interface AnimatedNumberProps {
  value: number;
  /** Formateador final; por defecto enteros en es-CO. */
  format?: (value: number) => string;
  /** Segundos. */
  duration?: number;
  className?: string;
}

const defaultFormat = (n: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.round(n));

/**
 * Interpolación numérica con `tabular-nums`. Escribe directamente en el DOM
 * (sin re-render por frame) y salta al valor final con movimiento reducido.
 */
export function AnimatedNumber({
  value,
  format = defaultFormat,
  duration = DURATION.reveal * 2.2,
  className = '',
}: AnimatedNumberProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const formatRef = useRef(format);
  formatRef.current = format;
  const motionValue = useMotionValue(reduced ? value : 0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const write = (v: number) => {
      node.textContent = formatRef.current(v);
    };
    if (reduced) {
      motionValue.set(value);
      write(value);
      return;
    }
    const unsubscribe = motionValue.on('change', write);
    const controls = animate(motionValue, value, { duration, ease: EASE_EDITORIAL });
    return () => {
      unsubscribe();
      controls.stop();
    };
  }, [value, duration, reduced, motionValue]);

  return (
    <span
      ref={ref}
      className={`tp-num ${className}`}
      aria-label={format(value)}
    >
      {format(reduced ? value : motionValue.get())}
    </span>
  );
}
