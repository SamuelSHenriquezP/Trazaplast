import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { ChevronUp, X } from 'lucide-react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { drawerMotion } from '@/lib/motion';

interface FloatingDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Ancho en escritorio (px). El contrato del mapa usa 380. */
  width?: number;
}

/**
 * Panel de inspección: floating drawer derecho (margen de 16px) en escritorio
 * y bottom sheet expandible en móvil. Nunca empuja el canvas 3D.
 */
export function FloatingDrawer({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  width = 380,
}: FloatingDrawerProps) {
  const isMobile = useIsMobile();
  const [expanded, setExpanded] = useState(false);
  const motionProps = drawerMotion(isMobile);
  const dragControls = useDragControls();

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key={isMobile ? 'sheet' : 'drawer'}
          aria-label={title}
          {...motionProps}
          drag={isMobile ? 'y' : false}
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.4 }}
          onDragEnd={(_, info) => {
            if (isMobile && (info.offset.y > 90 || info.velocity.y > 600)) onClose();
          }}
          style={isMobile ? undefined : { width }}
          className={`map-inspector tp-hud pointer-events-auto absolute z-30 flex flex-col overflow-hidden bg-tp-white/95 ${
            isMobile
              ? `inset-x-0 bottom-0 rounded-t-2xl border-b-0 ${expanded ? 'max-h-[78%]' : 'max-h-[46%]'}`
              : 'top-4 right-4 bottom-4 rounded-2xl'
          }`}
        >
          {isMobile && (
            <button
              type="button"
              onPointerDown={(event) => dragControls.start(event)}
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? 'Contraer panel' : 'Expandir panel'}
              aria-expanded={expanded}
              className="grid h-9 w-full shrink-0 touch-none cursor-grab place-items-center active:cursor-grabbing"
            >
              <span className="h-1 w-10 rounded-full bg-tp-line" />
            </button>
          )}

          <div className="flex items-start justify-between gap-3 px-4 pt-2 pb-3 md:px-5 md:pt-4">
            <div className="min-w-0">
              {eyebrow && <div className="tp-eyebrow mb-1">{eyebrow}</div>}
              <h2 className="text-lg leading-tight font-bold text-tp-ink">{title}</h2>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {isMobile && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  aria-label={expanded ? 'Contraer panel' : 'Expandir panel'}
                  className="grid h-12 w-12 cursor-pointer place-items-center rounded-xl text-tp-muted hover:bg-tp-ice"
                >
                  <ChevronUp
                    className={`h-5 w-5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar panel"
                className="grid h-12 w-12 cursor-pointer place-items-center rounded-xl text-tp-muted hover:bg-tp-ice hover:text-tp-ink md:h-10 md:w-10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-tp-line px-4 py-4 md:px-5">
            {children}
          </div>

          {footer && <div className="border-t border-tp-line px-4 py-2.5 md:px-5">{footer}</div>}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
