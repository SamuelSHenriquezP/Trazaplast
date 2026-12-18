import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { Transition, Variants } from 'motion/react';

/**
 * Presets de movimiento de Trazaplast.
 * Física seca y precisa: sin rebotes infantiles. Todo es interrumpible y
 * degrada con `prefers-reduced-motion` (MotionConfig reducedMotion="user" en App).
 */

export function useReducedMotion() {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export const DURATION = {
  instant: 0.12,
  fast: 0.18,
  base: 0.24,
  slow: 0.28,
  reveal: 0.42,
} as const;

/** Indicadores `layoutId`, chips y controles móviles. */
export const SPRING_TACTILE = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.8,
} as const satisfies Transition;

/** Paneles laterales y bottom sheets. */
export const SPRING_DRAWER = {
  type: 'spring',
  stiffness: 320,
  damping: 32,
} as const satisfies Transition;

/** Transiciones de vistas, reveals editoriales. */
export const TRANSITION_EDITORIAL: Transition = {
  duration: DURATION.base,
  ease: EASE_EDITORIAL,
};

/** Crossfade de respaldo cuando el usuario reduce el movimiento. */
export const TRANSITION_REDUCED: Transition = { duration: 0.15, ease: 'linear' };

/** Cascada de cápsulas HUD. */
export const STAGGER_HUD = 0.05;

/** Identificadores `layoutId` reservados (un solo indicador activo por grupo). */
export const LAYOUT_IDS = {
  navSidebar: 'nav-sidebar-indicator',
  navBottom: 'nav-bottom-indicator',
  filterCategory: 'filter-category-indicator',
  panelTabs: 'panel-tabs-indicator',
  journeyStage: 'journey-stage-indicator',
  dateRange: 'date-range-indicator',
} as const;

/** Entrada de bloque editorial (opacity + desplazamiento corto). */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: TRANSITION_EDITORIAL },
};

/** Contenedor que escalona a sus hijos. */
export function staggerContainer(stagger = STAGGER_HUD, delayChildren = 0): Variants {
  return {
    hidden: {},
    show: { transition: { staggerChildren: stagger, delayChildren } },
  };
}

/** Cápsula HUD que entra en cascada. */
export const hudItem: Variants = {
  hidden: { opacity: 0, y: -8 },
  show: { opacity: 1, y: 0, transition: TRANSITION_EDITORIAL },
};

/** Capa editorial de la Landing que se repliega al volar al mapa. */
export const editorialFold = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE_EDITORIAL } },
  exit: { opacity: 0, y: -28, transition: { duration: DURATION.base, ease: EASE_EDITORIAL } },
} as const;

/** Transición entre páginas operativas. */
export const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: TRANSITION_EDITORIAL },
  exit: { opacity: 0, y: -6, transition: { duration: DURATION.fast, ease: EASE_EDITORIAL } },
} as const;

/** Velo translúcido bajo vistas operativas sin mapa protagonista. */
export const veilTransition = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.slow * 1.6, ease: EASE_EDITORIAL } },
  exit: { opacity: 0, transition: { duration: DURATION.slow, ease: EASE_EDITORIAL } },
} as const;

/** Floating drawer (escritorio) y bottom sheet (móvil). */
export function drawerMotion(isMobile: boolean) {
  return isMobile
    ? {
        initial: { y: '100%', opacity: 1 },
        animate: { y: 0, opacity: 1 },
        exit: { y: '100%', opacity: 1 },
        transition: SPRING_DRAWER,
      }
    : {
        initial: { x: 32, opacity: 0 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 32, opacity: 0 },
        transition: SPRING_DRAWER,
      };
}

/** Parámetros de cámara (MapLibre y Canvas) — duraciones en milisegundos. */
export const CAMERA_MOTION = {
  flyMs: 950,
  flyCurve: 1.45,
  easeMs: 580,
  paddingMs: 380,
  markerFlyMs: 780,
  driftDegPerSecond: 0.45,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Duración de cámara: 0 (salto inmediato) con movimiento reducido. */
export function cameraMs(ms: number): number {
  return prefersReducedMotion() ? 0 : ms;
}
