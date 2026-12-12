import { ScanLine, Sparkles } from 'lucide-react';
import { TruthBadge } from '@/components/TruthBadge';
import type { VisionInspection } from '@/types/domain';
import './vision.css';

export function ScanOverlay() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="vision-grid absolute inset-0" />
      <div className="vision-sweep absolute inset-0" />
      <div className="vision-corners absolute inset-3" />
    </div>
  );
}

export function AnalysisPhoto({ url, inspection, simulated = false }: {
  url: string;
  inspection: VisionInspection | null;
  simulated?: boolean;
}) {
  const objects = inspection?.findings.filter((item) => item.category !== 'otro') ?? [];
  return (
    <figure className="overflow-hidden rounded-2xl border border-tp-line bg-tp-white text-left">
      <div className="flex items-center justify-between gap-2 bg-tp-petrol px-4 py-2.5 text-sm font-medium text-white">
        <span className="flex items-center gap-2" role="status">
          {inspection ? <Sparkles size={17} className="text-[#9ef9c4]" /> : <ScanLine size={17} />}
          {inspection ? 'Análisis completo' : 'Escaneando la foto…'}
        </span>
        <span className="text-xs text-tp-ice">{(inspection?.isSimulated ?? simulated) ? 'Simulación' : 'Gemini'}</span>
      </div>
      <div className="grid place-items-center bg-[#092b2c]">
        <div className="relative w-fit max-w-full overflow-hidden">
          <img src={url} alt={inspection ? 'Foto analizada con los objetos señalados' : 'Foto en análisis'} className="block max-h-[min(45dvh,440px)] w-auto max-w-full" />
          {!inspection && <ScanOverlay />}
          {objects.map((item, index) => (
            <div
              key={item.id + index}
              aria-hidden="true"
              className="vision-box pointer-events-none absolute rounded-lg border-2"
              style={{
                left: item.x + '%', top: item.y + '%',
                width: Math.min(item.width, 100 - item.x) + '%',
                height: Math.min(item.height, 100 - item.y) + '%',
                color: item.category === 'riesgo' ? '#ff805f' : item.category === 'plastico' ? '#86ffbb' : '#ffd783',
                animationDelay: Math.min(index * 90, 540) + 'ms',
              }}
            >
              <span className="absolute top-0 left-0 grid h-5 w-5 place-items-center rounded-br-md bg-current text-xs font-bold">
                <span className="text-tp-petrol">{index + 1}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      {!inspection ? (
        <figcaption className="px-4 py-3 text-sm text-tp-muted">
          Buscando plásticos y revisando posibles riesgos…
        </figcaption>
      ) : (
        <figcaption className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-tp-petrol">{inspection.suggestedMaterial}</p>
            <TruthBadge kind={inspection.isSimulated ? 'simulated' : 'ai'} />
          </div>
          {objects.length > 0 && (
            <ol className="grid gap-2 text-sm sm:grid-cols-2">
              {objects.map((item, index) => (
                <li key={item.id + index} className="flex items-start gap-2 rounded-lg bg-tp-bg px-3 py-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-tp-petrol text-xs font-bold text-white">{index + 1}</span>
                  {item.label}
                </li>
              ))}
            </ol>
          )}
          <p className="text-sm text-tp-muted">{inspection.stage1SceneSummary}</p>
        </figcaption>
      )}
    </figure>
  );
}
