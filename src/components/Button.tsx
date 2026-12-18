import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-tp-ocean text-white border border-tp-ocean hover:bg-[#085f57] hover:border-[#085f57]',
  accent:
    'bg-tp-coral text-tp-petrol border border-tp-coral hover:bg-[#dc7d47] hover:border-[#dc7d47]',
  secondary:
    'bg-tp-white text-tp-ink border border-tp-line hover:bg-tp-ice hover:border-tp-mist',
  ghost:
    'bg-transparent text-tp-ink border border-transparent hover:bg-tp-ice',
  danger:
    'bg-tp-white text-tp-danger border border-tp-danger/40 hover:bg-tp-danger/10',
};

/** Móvil: objetivo táctil >= 48px (md/lg); sm reduce solo desde `md`. */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-12 md:min-h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'min-h-12 md:min-h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'min-h-12 px-6 text-base rounded-xl gap-2.5',
};

export function buttonClasses(
  variant: ButtonVariant = 'secondary',
  size: ButtonSize = 'md',
  extra = '',
): string {
  return `inline-flex select-none items-center justify-center max-w-full font-semibold text-center whitespace-normal transition-[transform,background-color,border-color,color] duration-150 ease-editorial active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed disabled:border-tp-line disabled:bg-tp-sand disabled:text-tp-inactive disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${extra}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...props}>
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

/** Enlace de navegación con la misma apariencia que `Button` (sin anidar botón dentro de enlace). */
export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </Link>
  );
}
