import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  PlayCircle,
  X,
} from 'lucide-react';
import { DURATION, EASE_EDITORIAL, SPRING_TACTILE } from '@/lib/motion';
import { Badge } from './Badge';
import { Button } from './Button';

interface DemoStep {
  step: number;
  title: string;
  route: string;
  nature: 'Real' | 'Simulado' | 'Visión futura';
  description: string;
}

const JURY_GOLDEN_PATH: DemoStep[] = [
  {
    step: 1,
    title: 'Resumen de la operación',
    route: '/dashboard',
    nature: 'Simulado',
    description: 'Empiezas como administrador. Puedes cambiar de perfil y regresar a esta vista desde Perfil. Recarga la página para reiniciar la demo.',
  },
  {
    step: 2,
    title: 'Ubica el acopio de Chambacú',
    route: '/mapa',
    nature: 'Simulado',
    description: 'Pulsa Acopio Chambacú y abre el catálogo de materiales. También puedes consultar las alertas de plástico.',
  },
  {
    step: 3,
    title: 'Del comprador al centro',
    route: '/mercado',
    nature: 'Simulado',
    description: 'En Vista completa, pide 2 kg de PET. Baja a Pedidos recibidos para aceptar o rechazar la solicitud y revisa las existencias.',
  },
  {
    step: 4,
    title: 'Prueba la cámara y el análisis',
    route: '/reportes',
    nature: 'Real',
    description: 'Elige Centro Histórico o Bocagrande y pulsa Autorizar y subir foto. Gemini analiza tu imagen. Si cumple los requisitos, la demo marca la recolección y abre el mapa. La muestra es simulada.',
  },
  {
    step: 5,
    title: 'Lotes y requisitos de compra',
    route: '/lotes',
    nature: 'Simulado',
    description: 'Consulta el peso aceptado del lote y descarga el informe con las evidencias de entrega.',
  },
  {
    step: 6,
    title: 'Pasaporte del material',
    route: '/pasaporte',
    nature: 'Simulado',
    description: 'Abre el pasaporte de ejemplo y sigue el recorrido del material con su código QR.',
  },
  {
    step: 7,
    title: 'Resultados de la recuperación',
    route: '/impacto',
    nature: 'Simulado',
    description: 'Compara los kilos recuperados durante la jornada con los kilos aceptados por la empresa compradora.',
  },
];

export function JuryDemoGuide() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const routeIdx = JURY_GOLDEN_PATH.findIndex(
    (s) => location.pathname === s.route || location.pathname.startsWith(`${s.route}/`),
  );
  const [currentIdx, setCurrentIdx] = useState(() => (routeIdx >= 0 ? routeIdx : 0));

  useEffect(() => {
    if (routeIdx >= 0) setCurrentIdx(routeIdx);
  }, [routeIdx]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const active = JURY_GOLDEN_PATH[currentIdx] ?? JURY_GOLDEN_PATH[0]!;

  const goToStep = (idx: number) => {
    const safe = Math.max(0, Math.min(JURY_GOLDEN_PATH.length - 1, idx));
    setCurrentIdx(safe);
    const target = JURY_GOLDEN_PATH[safe];
    if (target) navigate(target.route);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-tp-line bg-tp-bg px-2.5 text-xs font-medium text-tp-petrol transition-all hover:bg-tp-ice active:scale-[0.98]"
        title="Abrir Modo Demo Guiada para el Jurado"
      >
        <PlayCircle className="h-3.5 w-3.5 text-tp-coral" />
        <span>Guía</span>
      </button>

      {createPortal(<AnimatePresence>
        {open && (
          <motion.div
            key="jury-demo-dialog"
            role="dialog"
            aria-label="Modo Demo Guiada para el Jurado"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: DURATION.base, ease: EASE_EDITORIAL }}
            className="tour-guide fixed right-4 bottom-20 z-50 max-h-[calc(100dvh-10rem)] w-[348px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-tp-line bg-tp-white/96 p-4 shadow-hud backdrop-blur-md md:bottom-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-tp-line pb-2.5">
              <div className="flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-tp-ocean" />
                <span className="text-xs font-bold text-tp-petrol">
                  Recorrido guiado
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to="/"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-tp-ocean hover:bg-tp-ice"
                  title="Ver portada pública"
                >
                  Portada
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar guía de demo"
                  className="cursor-pointer rounded-lg p-1 text-tp-muted transition-colors hover:bg-tp-bg hover:text-tp-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              <progress aria-label="Avance del recorrido" value={active.step} max={JURY_GOLDEN_PATH.length} />
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.step}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tp-num text-[11px] font-bold text-tp-muted">
                      Paso {active.step} de {JURY_GOLDEN_PATH.length}
                    </span>
                    <Badge
                      tone={
                        active.nature === 'Real'
                          ? 'success'
                          : active.nature === 'Simulado'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {active.nature}
                    </Badge>
                  </div>

                  <h3 className="text-sm font-bold text-tp-ink">{active.title}</h3>
                  <p className="text-xs leading-relaxed text-tp-muted">{active.description}</p>
                </motion.div>
              </AnimatePresence>

              <div className="flex flex-wrap gap-1 pt-1">
                {JURY_GOLDEN_PATH.map((s, idx) => (
                  <motion.button
                    key={s.step}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    transition={SPRING_TACTILE}
                    aria-label={`Ir al paso ${s.step}: ${s.title}`}
                    aria-current={idx === currentIdx ? 'step' : undefined}
                    onClick={() => goToStep(idx)}
                    className={`tp-num h-7 w-7 cursor-pointer rounded-lg text-xs font-bold transition-colors ${
                      idx === currentIdx
                        ? 'bg-tp-petrol text-tp-bg'
                        : idx < currentIdx
                          ? 'bg-tp-sage/60 text-tp-petrol'
                          : 'border border-tp-line bg-tp-bg text-tp-muted hover:bg-tp-ice'
                    }`}
                  >
                    {s.step}
                  </motion.button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={currentIdx === 0}
                  onClick={() => goToStep(currentIdx - 1)}
                >
                  Anterior
                </Button>
                {currentIdx < JURY_GOLDEN_PATH.length - 1 ? (
                  <Button
                    size="sm"
                    variant="accent"
                    icon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() => goToStep(currentIdx + 1)}
                  >
                    Siguiente paso
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setOpen(false);
                      setCurrentIdx(0);
                    }}
                  >
                    Finalizar recorrido
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}
