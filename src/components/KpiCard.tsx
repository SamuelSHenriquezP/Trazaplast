import type { LucideIcon } from 'lucide-react';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { SpotlightCard } from '@/components/SpotlightCard';
import { TruthBadge } from '@/components/TruthBadge';
import { truthSurfaceClass, type TruthKind } from '@/lib/truth';

interface KpiBreakdownItem {
  label: string;
  value: string;
  truth: TruthKind;
}

interface KpiCardProps {
  label: string;
  value: number;
  /** Formateador de la cifra animada (kg, COP…). */
  format?: (value: number) => string;
  icon: LucideIcon;
  /** Veracidad de la cifra principal: define superficie y borde. */
  truth?: TruthKind;
  /** Texto secundario de una línea. */
  hint?: string;
  /** Hasta 2–3 datos secundarios con su propia veracidad. */
  breakdown?: KpiBreakdownItem[];
  className?: string;
}

export function KpiCard({
  label,
  value,
  format,
  icon: Icon,
  truth,
  hint,
  breakdown,
  className = '',
}: KpiCardProps) {
  const surface = truth ? truthSurfaceClass(truth) : 'tp-surface';
  return (
    <SpotlightCard
      surface="light"
      className={`${surface} flex min-w-0 flex-col justify-between gap-4 p-4 transition-colors hover:border-tp-mist md:p-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="tp-eyebrow">{label}</p>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-tp-line bg-tp-white text-tp-petrol">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div>
        <p className="tp-title text-[2rem] leading-none md:text-[2.5rem]">
          <AnimatedNumber value={value} format={format} />
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {truth && <TruthBadge kind={truth} />}
          {hint && <span className="text-xs text-tp-muted">{hint}</span>}
        </div>
      </div>

      {breakdown && breakdown.length > 0 && (
        <dl className="space-y-1.5 border-t border-tp-line pt-3">
          {breakdown.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
              <dt className="flex items-center gap-1.5 text-tp-muted">
                <TruthBadge kind={item.truth} label={item.label} />
              </dt>
              <dd className="tp-num font-medium text-tp-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </SpotlightCard>
  );
}
