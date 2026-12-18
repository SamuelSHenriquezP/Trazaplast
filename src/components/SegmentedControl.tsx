import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { SPRING_TACTILE } from '@/lib/motion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** `layoutId` único por grupo (ver LAYOUT_IDS) para el indicador deslizante. */
  layoutId: string;
  ariaLabel: string;
  className?: string;
  /** Oculta etiquetas por debajo de `sm` (solo icono). */
  iconOnlyOnMobile?: boolean;
}

/** Control segmentado con indicador deslizante `layoutId` (filtros, pestañas). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className = '',
  iconOnlyOnMobile = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex max-w-full overflow-x-auto items-center gap-0.5 rounded-xl border border-tp-line bg-tp-bg p-0.5 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={event => {
              const index = options.indexOf(option);
              const target = ({
                Home: 0,
                End: options.length - 1,
                ArrowRight: (index + 1) % options.length,
                ArrowLeft: (index + options.length - 1) % options.length,
              } as Record<string, number>)[event.key];
              if (target === undefined) return;
              event.preventDefault();
              event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus();
              onChange(options[target]!.value);
            }}
            onClick={() => onChange(option.value)}
            className={`relative inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[0.6rem] px-3 text-sm font-medium whitespace-nowrap transition-colors md:min-h-9 ${
              active ? 'text-tp-petrol' : 'text-tp-muted hover:text-tp-ink'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TACTILE}
                className="absolute inset-0 rounded-[0.6rem] border border-tp-line bg-tp-white"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.icon}
              <span className={iconOnlyOnMobile ? 'hidden sm:inline' : undefined}>
                {option.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
