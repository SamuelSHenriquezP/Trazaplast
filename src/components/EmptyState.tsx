import { isValidElement, type ComponentType, type ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode | ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  const renderIcon = () => {
    if (!icon) return null;
    if (isValidElement(icon)) return icon;
    if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null && '$$typeof' in icon)) {
      const IconComp = icon as ComponentType<{ className?: string }>;
      return <IconComp className="h-5 w-5" />;
    }
    return icon;
  };

  return (
    <div className="tp-surface-estimated flex flex-col items-center justify-center px-6 py-8 text-center">
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-tp-line bg-tp-white text-tp-petrol">
          {renderIcon()}
        </div>
      )}
      <h4 className="text-base font-bold text-tp-ink">{title}</h4>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-tp-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
