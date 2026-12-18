import { useReducedMotion } from '@/lib/motion';
import { motion } from 'motion/react';
import {
  BadgeCheck,
  Camera,
  Check,
  CircleDashed,
  MapPin,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { TruthBadge } from '@/components/TruthBadge';
import { DURATION, EASE_EDITORIAL } from '@/lib/motion';

/**
 * Mini-vistas interactivas del producto para el recorrido editorial de la Landing.
 * Siempre etiquetadas como "Ilustración de flujo" para cumplir la regla de honestidad visual.
 */
export function StagePreviewMock({ stageId }: { stageId: string }) {
  const reduced = useReducedMotion();
  if (stageId === 'recuperacion') {
    return (
      <div className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-tp-line bg-tp-bg p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="tp-eyebrow">Oportunidad territorial</span>
          <TruthBadge kind="demo" label="Ejemplo de flujo" />
        </div>

        <div className="rounded-xl border border-tp-line bg-tp-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-tp-ink">PET transparente · Botellas</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-tp-muted">
                <MapPin className="h-3.5 w-3.5 text-tp-coral" />
                Franja costera Bocagrande
              </p>
            </div>
            <span className="tp-num rounded-lg bg-tp-ice px-2.5 py-1 text-xs font-bold text-tp-petrol">
              $1.000 COP/kg
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-tp-muted">Progreso del pedido</span>
              <span className="tp-num font-bold text-tp-ink">68 / 100 kg</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-tp-line">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '68%' }}
                transition={{ duration: reduced ? 0 : 0.9, ease: EASE_EDITORIAL }}
                className="h-full rounded-full bg-tp-ocean"
              />
            </div>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-tp-muted">
          Ingreso bruto estimado visible en tiempo real, aclarando siempre que no descuenta costos
          operativos.
        </p>
      </div>
    );
  }

  if (stageId === 'clasificacion') {
    return (
      <div className="relative flex h-full flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-tp-petrol bg-tp-petrol p-5 text-tp-bg">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-tp-ice uppercase">
            <Camera className="h-3.5 w-3.5 text-tp-sage" />
            Cámara asistida
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-white/30 bg-white/8 px-2 py-0.5 text-[10px] font-medium text-tp-ice">
            <Sparkles className="h-3 w-3 text-tp-sage" />
            Sugerencia IA
          </span>
        </div>

        <div className="relative rounded-xl border border-white/15 bg-black/25 p-4">
          <span className="absolute top-2 left-2 h-3 w-3 border-t-2 border-l-2 border-tp-sage" />
          <span className="absolute top-2 right-2 h-3 w-3 border-t-2 border-r-2 border-tp-sage" />
          <span className="absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 border-tp-sage" />
          <span className="absolute right-2 bottom-2 h-3 w-3 border-r-2 border-b-2 border-tp-sage" />

          <motion.div
            initial={{ y: 0, opacity: 0.4 }}
            animate={reduced ? { opacity: 0 } : { y: [0, 112, 0], opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 2.8, repeat: reduced ? 0 : 1, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-x-3 top-3 h-[1.5px] bg-tp-sage/80"
          />

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-dashed border-white/25 bg-white/6 p-2.5">
              <p className="text-[10px] text-tp-ice/75">Objeto detectado</p>
              <p className="mt-0.5 font-medium text-tp-bg">Botella plástica</p>
            </div>
            <div className="rounded-lg border border-dashed border-white/25 bg-white/6 p-2.5">
              <p className="text-[10px] text-tp-ice/75">Color visible</p>
              <p className="mt-0.5 font-medium text-tp-bg">Transparente</p>
            </div>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-tp-ice/75">
          Autocompleta el formulario sin certificar químicamente el polímero ni el peso real.
          Fallback manual 100% disponible.
        </p>
      </div>
    );
  }

  if (stageId === 'trazabilidad') {
    const steps = ['Recuperado', 'Clasificado', 'Validado', 'Entregado'];
    return (
      <div className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-tp-line bg-tp-bg p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="tp-eyebrow">Pasaporte digital</p>
            <p className="tp-num mt-0.5 text-lg font-bold text-tp-ink">TP-00021</p>
          </div>
          <div className="grid h-11 w-11 place-items-center rounded-xl border border-tp-line bg-tp-white text-tp-petrol">
            <QrCode className="h-6 w-6" />
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-tp-line bg-tp-white p-3.5">
          {steps.map((label, idx) => {
            const done = idx < 3;
            return (
              <motion.div
                key={label}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reduced ? 0 : DURATION.base, delay: reduced ? 0 : idx * 0.08, ease: EASE_EDITORIAL }}
                className="flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-tp-ink">
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-full ${
                      done ? 'bg-tp-sage text-tp-success' : 'border border-dashed border-tp-muted text-tp-muted'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : <CircleDashed className="h-3 w-3" />}
                  </span>
                  {label}
                </span>
                <span className="text-[11px] text-tp-muted">
                  {done ? 'Registrado' : 'Pendiente'}
                </span>
              </motion.div>
            );
          })}
        </div>

        <p className="text-[11px] text-tp-muted">
          Consulta pública por QR sin exponer datos personales ni ubicaciones privadas.
        </p>
      </div>
    );
  }

  if (stageId === 'industria') {
    const rules = [
      { label: 'Tipo de material (PET)', ok: true },
      { label: 'Color transparente', ok: true },
      { label: 'Peso mínimo consolidado', ok: true },
      { label: 'Verificación de limpieza en ECA', ok: false },
    ];
    return (
      <div className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-tp-line bg-tp-bg p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="tp-eyebrow">Motor determinista</span>
          <TruthBadge kind="demo" label="Reglas explícitas" />
        </div>

        <div className="divide-y divide-tp-line rounded-xl border border-tp-line bg-tp-white px-3.5">
          {rules.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-2 py-2.5 text-xs">
              <span className="font-medium text-tp-ink">{r.label}</span>
              {r.ok ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-tp-sage/70 px-2 py-0.5 text-[11px] font-medium text-tp-success">
                  <BadgeCheck className="h-3 w-3" />
                  Cumple
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-tp-muted/50 bg-tp-sand/60 px-2 py-0.5 text-[11px] font-medium text-tp-muted">
                  Pendiente
                </span>
              )}
            </div>
          ))}
        </div>

        <p className="text-[11px] text-tp-muted">
          Sin porcentajes inventados: señala exactamente qué requisito falta verificar antes del
          traslado.
        </p>
      </div>
    );
  }

  // Etapa 05: Impacto
  return (
    <div className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-tp-line bg-tp-bg p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="tp-eyebrow">Separación de veracidad</span>
        <TruthBadge kind="verified" label="Cero doble conteo" />
      </div>

      <div className="space-y-3 rounded-xl border border-tp-line bg-tp-white p-4">
        {[
          { label: 'Declarado en campo', pct: 86, color: 'bg-tp-mist', truth: 'declared' as const },
          { label: 'Verificado en recepción', pct: 64, color: 'bg-tp-ocean', truth: 'verified' as const },
          {
            label: 'Aprovechamiento documentado',
            pct: 48,
            color: 'bg-tp-success',
            truth: 'confirmed' as const,
          },
        ].map((bar) => (
          <div key={bar.label}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-tp-ink">{bar.label}</span>
              <TruthBadge kind={bar.truth} />
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-tp-line">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${bar.pct}%` }}
                transition={{ duration: reduced ? 0 : 0.85, ease: EASE_EDITORIAL }}
                className={`h-full rounded-full ${bar.color}`}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-tp-muted">
        Cada lote se contabiliza una sola vez por su identificador único a lo largo de todo su
        ciclo.
      </p>
    </div>
  );
}
