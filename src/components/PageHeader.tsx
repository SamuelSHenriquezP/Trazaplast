import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Micro-etiqueta técnica sobre el título. */
  eyebrow?: ReactNode;
  /** Acciones a la derecha (selector de fechas, acción principal…). */
  actions?: ReactNode;
  /** Insignias de contexto bajo el título (p. ej. `TruthBadge`). */
  meta?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  meta,
  className = '',
}: PageHeaderProps) {
  return (
    <header
      className={`flex flex-col gap-4 md:flex-row md:items-end md:justify-between ${className}`}
    >
      <div className="min-w-0">
        {eyebrow && <div className="tp-eyebrow mb-2">{eyebrow}</div>}
        <h1 className="tp-title text-[1.75rem] md:text-4xl">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-tp-muted md:text-base">
            {description}
          </p>
        )}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
