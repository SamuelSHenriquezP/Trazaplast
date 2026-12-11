import type { ReactNode } from 'react';

type CardTone = 'default' | 'estimated' | 'verified' | 'petrol' | 'ice';

interface CardProps {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  tone?: CardTone;
}

const TONE_CLASSES: Record<CardTone, string> = {
  default: 'tp-surface',
  estimated: 'tp-surface-estimated',
  verified: 'tp-surface-verified',
  petrol: 'rounded-2xl border border-tp-petrol bg-tp-petrol text-tp-bg',
  ice: 'rounded-2xl border border-tp-line bg-tp-ice',
};

/** Plano base: borde de 1px, sin sombras pesadas. */
export function Card({ children, className = '', padded = true, tone = 'default' }: CardProps) {
  return (
    <div className={`${TONE_CLASSES[tone]} ${padded ? 'p-5 md:p-6' : ''} ${className}`}>
      {children}
    </div>
  );
}
