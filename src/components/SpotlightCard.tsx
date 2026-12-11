import { useRef, type MouseEvent, type ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** `dark` para cristal sobre el mapa 3D; `light` para superficies claras. */
  surface?: 'dark' | 'light';
}

/**
 * Superficie interactiva con haz especular sutil que sigue al cursor
 * (patrón Linear / Vercel / Apple). Cero re-renders de React: actualiza CSS vars en el DOM.
 */
export function SpotlightCard({
  children,
  className = '',
  surface = 'light',
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      className={`tp-spotlight ${
        surface === 'dark' ? 'tp-spotlight-dark' : 'tp-spotlight-light'
      } relative overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}
