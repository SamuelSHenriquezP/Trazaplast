import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', onChange);
  return () => viewport?.removeEventListener('resize', onChange);
}

export function usePageZoomed() {
  return useSyncExternalStore(subscribe, () => (window.visualViewport?.scale ?? 1) > 1.01, () => false);
}

export function MapExit() {
  const zoomed = usePageZoomed();
  const link = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!zoomed || !viewport) return;
    const position = () => {
      if (!link.current) return;
      const { offsetLeft, offsetTop, scale } = viewport;
      link.current.style.transform = 'translate(' + offsetLeft + 'px,' + offsetTop + 'px) scale(' + 1 / scale + ') translate(12px,12px)';
    };
    position();
    viewport.addEventListener('scroll', position);
    viewport.addEventListener('resize', position);
    return () => {
      viewport.removeEventListener('scroll', position);
      viewport.removeEventListener('resize', position);
    };
  }, [zoomed]);

  const exit = (
    <Link ref={link} to="/dashboard" replace aria-label="Salir del mapa e ir al inicio"
      className={'pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-bold ' +
        (zoomed ? 'fixed top-0 left-0 z-[45] origin-top-left bg-tp-petrol text-white shadow-hud' : 'text-tp-petrol md:hidden')}>
      <ArrowLeft size={18} />Salir
    </Link>
  );
  return zoomed ? createPortal(exit, document.body) : exit;
}
