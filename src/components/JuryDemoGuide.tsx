import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  PlayCircle,
  X,
} from 'lucide-react';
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
    title: 'Portada panorámica 3D de Cartagena',
    route: '/',
    nature: 'Real',
    description: 'Cartografía OSM real con 3.303 edificios 3D y recorrido aéreo sin desmontar WebGL.',
  },
  {
    step: 2,
    title: 'Centro de Operaciones 3D y coordenadas',
    route: '/mapa',
    nature: 'Real',
    description: 'Pega coordenadas o toca un punto (Bocagrande, El Laguito, Centro) para enfocarlo en 3D.',
  },
  {
    step: 3,
    title: 'Reporte ciudadano 3 pasos y Escáner Vision',
    route: '/reportes',
    nature: 'Simulado',
    description: 'Carga foto, ejecuta TRAZAPLAST Vision (1 llamada o 3 etapas con Zod) y publica en el mapa.',
  },
  {
    step: 4,
    title: 'Demanda industrial y calculadora de ingresos',
    route: '/oportunidades',
    nature: 'Simulado',
    description: 'Calcula ingreso bruto estimado (Peso × $/kg), participa en una solicitud y registra costos.',
  },
  {
    step: 5,
    title: 'Lotes, consolidación y compatibilidad determinista',
    route: '/lotes',
    nature: 'Real',
    description: 'Evalúa criterios (cumple / no_cumple / pendiente), reserva atómicamente y descarga PDF + QR.',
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
  const [currentIdx, setCurrentIdx] = useState(0);
  const navigate = useNavigate();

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
        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-tp-line bg-tp-bg px-2.5 text-xs font-medium text-tp-petrol transition-colors hover:bg-tp-ice"
        title="Abrir Modo Demo Guiada para el Jurado"
      >
        <PlayCircle className="h-3.5 w-3.5 text-tp-coral" />
        <span className="hidden lg:inline">Demo Jurado</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Modo Demo Guiada para el Jurado"
          className="fixed right-4 bottom-20 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-tp-line bg-tp-white p-4 shadow-xl md:bottom-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-tp-line pb-2.5">
            <div className="flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-tp-ocean" />
              <span className="text-xs font-bold text-tp-petrol">
                Modo Demo Guiada · Jurado
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar guía de demo"
              className="cursor-pointer rounded-lg p-1 text-tp-muted hover:bg-tp-bg hover:text-tp-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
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

            <div className="flex flex-wrap gap-1 pt-1">
              {JURY_GOLDEN_PATH.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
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
                </button>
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
                  onClick={() => setOpen(false)}
                >
                  Finalizar recorrido
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
