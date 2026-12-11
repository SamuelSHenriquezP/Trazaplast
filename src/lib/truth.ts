import {
  BadgeCheck,
  Calculator,
  CheckCircle2,
  ClipboardPen,
  FlaskConical,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

/**
 * Regla de honestidad visual:
 * - Simulado / estimado / declarado / sugerido por IA → superficie Arena + borde discontinuo.
 * - Verificado / confirmado → borde sólido + Verde salvia.
 */
export type TruthKind =
  | 'verified'
  | 'confirmed'
  | 'declared'
  | 'estimated'
  | 'simulated'
  | 'ai'
  | 'demo';

export interface TruthMeta {
  label: string;
  solid: boolean;
  icon: LucideIcon;
}

export const TRUTH_META: Record<TruthKind, TruthMeta> = {
  verified: { label: 'Verificado', solid: true, icon: BadgeCheck },
  confirmed: { label: 'Confirmado', solid: true, icon: CheckCircle2 },
  declared: { label: 'Declarado', solid: false, icon: ClipboardPen },
  estimated: { label: 'Estimado', solid: false, icon: Calculator },
  simulated: { label: 'Simulado', solid: false, icon: FlaskConical },
  ai: { label: 'Sugerencia IA', solid: false, icon: Sparkles },
  demo: { label: 'Demostración', solid: false, icon: FlaskConical },
};

export function isSolidTruth(kind: TruthKind): boolean {
  return TRUTH_META[kind].solid;
}

/** Clase de superficie (tarjetas, campos) según la veracidad del dato. */
export function truthSurfaceClass(kind: TruthKind): string {
  return isSolidTruth(kind) ? 'tp-surface-verified' : 'tp-surface-estimated';
}
