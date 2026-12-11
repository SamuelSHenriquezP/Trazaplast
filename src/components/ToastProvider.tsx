import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { DURATION, EASE_EDITORIAL } from '@/lib/motion';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), 4800);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--size-bottomnav)+env(safe-area-inset-bottom)+0.75rem)] z-[60] flex flex-col gap-2 md:inset-x-auto md:right-4 md:bottom-4 md:w-full md:max-w-sm"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: DURATION.base, ease: EASE_EDITORIAL }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-tp-line bg-tp-white p-3.5 shadow-hud"
            >
              <span className="mt-0.5 shrink-0">
                {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-tp-success" />}
                {toast.tone === 'info' && <Info className="h-4 w-4 text-tp-info" />}
                {toast.tone === 'warning' && <AlertTriangle className="h-4 w-4 text-tp-amber" />}
                {toast.tone === 'error' && <AlertTriangle className="h-4 w-4 text-tp-danger" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-tp-ink">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-tp-muted">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Cerrar notificación"
                className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-md text-tp-muted hover:bg-tp-ice hover:text-tp-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider');
  return ctx;
}
