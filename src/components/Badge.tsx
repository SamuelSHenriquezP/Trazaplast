import type { ReactNode } from 'react';

export type BadgeTone =
  | 'default'
  | 'neutral'
  | 'action'
  | 'confirmed'
  | 'success'
  | 'warning'
  | 'risk'
  | 'info'
  | 'demo';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

/** Para estados de veracidad de datos usar `TruthBadge`; `Badge` cubre estados funcionales. */
const TONE_CLASSES: Record<BadgeTone, string> = {
  default: 'bg-tp-white text-tp-muted border-tp-line',
  neutral: 'bg-tp-white text-tp-muted border-tp-line',
  action: 'bg-tp-ice text-tp-petrol border-tp-mist/60',
  confirmed: 'bg-tp-sage/60 text-tp-success border-tp-line',
  success: 'bg-tp-sage/60 text-tp-success border-tp-line',
  warning: 'bg-tp-amber/15 text-[#8a5d12] border-tp-amber/45',
  risk: 'bg-tp-danger/10 text-tp-danger border-tp-danger/35',
  info: 'bg-tp-ice text-tp-ocean border-tp-mist/60',
  demo: 'bg-tp-sand/60 text-tp-muted border-dashed border-tp-muted/50',
};

export function Badge({ tone = 'default', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
