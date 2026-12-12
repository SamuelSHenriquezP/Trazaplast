import { useEffect, useState } from 'react';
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
    title: 'Dashboard operativo y actividad territorial',
    route: '/dashboard',
    nature: 'Real',
    description: 'KPIs con separación de veracidad, filtro temporal real y salto directo en 3D a cualquier sector de Cartagena.',
  },
  {
    step: 2,
    title: 'Centro de Operaciones 3D y coordenadas',
    route: '/mapa',
    nature: 'Real',
    description: 'Cartografía OSM 3D con 3.303 edificios, sombras de contacto y marcado exacto de puntos o coordenadas.',
  },
  {
    step: 3,
    title: 'Reporte ciudadano 3 pasos y Escáner Vision',
    route: '/reportes',
    nature: 'Simulado',
    description: 'Carga foto o abre cámara, ejecuta TRAZAPLAST Vision (1 llamada o 3 etapas con Zod) y publica en el mapa.',
  },
  {
    step: 4,
    title: 'Demanda industrial y calculadora de ingresos',
    route: '/oportunidades',
    nature: 'Simulado',
    description: 'Calcula ingreso bruto estimado (Peso × $/kg), participa en una solicitud y registra costos operativos.',
  },
  {
    step: 5,
    title: 'Lotes, consolidación y compatibilidad determinista',
    route: '/lotes',
    nature: 'Real',
    description: 'Evalúa criterios (cumple / no_cumple / pendiente), reserva atómicamente y descarga constancia PDF + QR.',
  },
  {
    step: 6,
    title: 'Pasaporte Digital QR público',
    route: '/pasaporte',
    nature: 'Real',
    description: 'Escanea el QR del lote con 6 hitos y privacidad estricta sin exponer datos personales.',
  },
  {
    step: 7,
    title: 'Dashboard de Impacto y contratos del Asistente',
    route: '/impacto',
    nature: 'Visión futura',
    description: 'Gráficas Recharts sin doble conteo, simulación económica honesta y 9 herramientas de Function Calling.',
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
        <span className="hidden lg:inline">Demo Jurado</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="jury-demo-dialog"
            role="dialog"
            aria-label="Modo Demo Guiada para el Jurado"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: DURATION.base, ease: EASE_EDITORIAL }}
            className="fixed right-4 bottom-20 z-50 w-[348px] max-w-[calc(100vw-2rem)] rounded-2xl border border-tp-line bg-tp-white/96 p-4 shadow-hud backdrop-blur-md md:bottom-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-tp-line pb-2.5">
              <div className="flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-tp-ocean" />
                <span className="text-xs font-bold text-tp-petrol">
                  Modo Demo Guiada · Jurado
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to="/"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-tp-ocean hover:bg-tp-ice"
                  title="Ver portada pública 3D"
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
      </AnimatePresence>
    </>
  );
}
