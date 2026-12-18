import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { X } from 'lucide-react';
import { DURATION, EASE_EDITORIAL } from '@/lib/motion';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function Modal({ open, ...props }: ModalProps) {
  return createPortal(
    <AnimatePresence>
      {open && <ModalSurface {...props} />}
    </AnimatePresence>,
    document.body,
  );
}

function ModalSurface({ onClose, title, children }: Omit<ModalProps, 'open'>) {
  const ref = useRef<HTMLDialogElement>(null);
  const present = useIsPresent();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('input[type=search]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <motion.dialog
      ref={ref}
      aria-label={title}
      aria-modal="true"
      data-leaving={!present}
      inert={!present}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.99, transition: { duration: DURATION.instant } }}
      transition={{ duration: DURATION.base, ease: EASE_EDITORIAL }}
      onCancel={(event) => {
        event.preventDefault();
        if (present) onClose();
      }}
      onClick={(e) => {
        if (present && e.target === e.currentTarget) onClose();
      }}
      className="tp-dialog m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white text-tp-ink shadow-xl backdrop:bg-tp-petrol/45 backdrop:backdrop-blur-sm"
    >
      <div className="p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-tp-ink">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-lg text-tp-muted hover:bg-tp-ice hover:text-tp-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </motion.dialog>
  );
}
