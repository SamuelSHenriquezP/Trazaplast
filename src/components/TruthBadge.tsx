import { TRUTH_META, isSolidTruth, type TruthKind } from '@/lib/truth';

interface TruthBadgeProps {
  kind: TruthKind;
  /** Reemplaza la etiqueta por defecto (p. ej. "Ingreso estimado"). */
  label?: string;
  className?: string;
}

/**
 * Insignia de veracidad.
 * Simulado / estimado / declarado / IA → Arena + borde discontinuo.
 * Verificado / confirmado → borde sólido + Verde salvia.
 */
export function TruthBadge({ kind, label, className = '' }: TruthBadgeProps) {
  const meta = TRUTH_META[kind];
  const Icon = meta.icon;
  const solid = isSolidTruth(kind);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        solid
          ? 'border border-solid border-tp-line bg-tp-sage text-tp-petrol'
          : 'border border-dashed border-tp-muted/55 bg-tp-sand/70 text-tp-petrol'
      } ${className}`}
    >
      <Icon
        aria-hidden="true"
        className={`h-3.5 w-3.5 ${solid ? 'text-tp-success' : 'text-tp-muted'}`}
      />
      {label ?? meta.label}
    </span>
  );
}
