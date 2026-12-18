import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, MapPin, Upload } from 'lucide-react';
import { Button } from '@/components/Button';
import { REFERENCE_LANDMARKS } from '@/lib/geoProjection';
import { pickupBlockReason } from '@/domain/vision/visionSchema';
import { createAIProvider, validateAndCompressImage } from '@/services/ai/aiProvider';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { VisionInspection } from '@/types/domain';
import bottle from './bottle.webp';
import { AnalysisPhoto } from './AnalysisPhoto';

const locations = [
  { ...REFERENCE_LANDMARKS.centroHistorico, category: 'zona_turistica' },
  { ...REFERENCE_LANDMARKS.bocagrande, name: 'Bocagrande', category: 'playa' },
] as const;

export function QuickPickup({ onDetailed, sample }: { onDetailed: () => void; sample: string }) {
  const navigate = useNavigate();
  const { addReportPoint, saveVisionInspection } = useDemoRepository();
  const [place, setPlace] = useState<(typeof locations)[number]>(locations[0]);
  const [photo, setPhoto] = useState('');
  const [result, setResult] = useState<VisionInspection | null>(null);
  const [busy, setBusy] = useState(false);
  const [example, setExample] = useState(false);
  const [message, setMessage] = useState('');
  const [pickup, setPickup] = useState('');
  const [stay, setStay] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!photo && !message) return;
    const frame = requestAnimationFrame(() => viewer.current?.scrollIntoView({
      block: busy ? 'center' : 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    }));
    return () => cancelAnimationFrame(frame);
  }, [photo, busy, message]);

  useEffect(() => {
    if (!pickup || stay) return;
    const timer = window.setTimeout(() => navigate('/mapa', { state: { focusPickup: pickup } }), 3500);
    return () => clearTimeout(timer);
  }, [pickup, stay, navigate]);

  async function scan(file: File | null) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setExample(!file);
    setMessage('');
    setPhoto('');
    setResult(null);
    setStay(false);
    try {
      const url = file ? (await validateAndCompressImage(file)).dataUrl : sample;
      if (!mounted.current) return;
      setPhoto(url);
      const inspection = await createAIProvider(!file).analyzeImage({
        imageDataUrl: url, mode: 'deep_3_stage', consentAccepted: true,
      });
      if (!mounted.current) return;
      setResult(inspection);
      const reason = pickupBlockReason(inspection);
      if (reason) {
        saveVisionInspection(inspection);
        setMessage(reason);
        return;
      }
      const report = await addReportPoint({
        title: 'Recolección · ' + place.name,
        coords: { lat: place.lat, lon: place.lon },
        sectorId: place.id, zoneCategory: place.category,
        declaredMaterial: inspection.suggestedMaterial,
        description: 'Punto de ejemplo en ' + place.name + '. ' + inspection.stage1SceneSummary,
        mapStatus: 'pendiente', photoDataUrl: url, photoConsent: true,
        aiInspectionId: inspection.id, aiMaterial: inspection.suggestedMaterial,
        aiSummary: inspection.stage1SceneSummary, aiRecommendation: inspection.stage3CriticalReview,
        aiSimulated: inspection.isSimulated,
      });
      if (!report) throw new Error('No se pudo marcar la recolección. Intenta de nuevo.');
      saveVisionInspection({ ...inspection, reportId: report.id });
      setPickup(report.id);
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof TypeError) && error.message.length < 160
        ? error.message : 'No se pudo completar el análisis. Revisa la conexión y vuelve a intentarlo.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4" aria-label="Reporte rápido">
      {!busy && !pickup && <>
        <div className="photo-stage">
          <img src={bottle} alt="" />
          <div>
            <span><MapPin size={16} /> Reporte rápido</span>
            <h2>¿Encontraste plástico?</h2>
            <p>Elige el punto y sube una foto para marcarlo en el mapa.</p>
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-tp-petrol">Punto de ejemplo</legend>
          <div className="grid grid-cols-2 gap-2">
            {locations.map((location) => (
              <button key={location.id} type="button" aria-pressed={place === location}
                onClick={() => setPlace(location)}
                className={'flex min-h-12 items-center justify-center gap-1 rounded-xl border px-2 text-sm font-medium ' +
                  (place === location ? 'border-tp-petrol bg-tp-petrol text-white' : 'border-tp-line bg-tp-white text-tp-petrol')}>
                <MapPin size={16} className="shrink-0" />{location.name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="pickup-upload">
          <p id="upload-notice">
            Gemini analizará tu foto. Si detecta plástico sin riesgos, marcará {place.name} en la demo. Evita rostros y datos personales.
          </p>
          <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-tp-ocean px-5 text-sm font-bold text-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-tp-petrol">
            <Upload size={18} />Autorizar y subir foto
            <input type="file" className="sr-only" aria-describedby="upload-notice" accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void scan(file);
              }} />
          </label>
          <div>
            <button type="button" className="text-sm font-medium text-tp-ocean underline underline-offset-4" onClick={() => void scan(null)}>
              Usar foto de ejemplo
            </button>
            <p className="text-sm text-tp-muted">Análisis simulado</p>
          </div>
        </div>
        <Button className="w-full" variant="secondary" icon={<Camera size={17} />} onClick={onDetailed}>Cámara y reporte con GPS</Button>
      </>}
      <div ref={viewer} className="scroll-mt-20 space-y-3">
        {busy && !photo && <p role="status">Preparando foto…</p>}
        {pickup && (
          <div role="status" className="rounded-xl bg-tp-sage/40 p-3 text-tp-petrol">
            <p className="flex items-center gap-2 font-bold"><CheckCircle2 size={18} />Alerta creada en {place.name}</p>
            <p className="mt-1 text-sm">{stay ? 'Disponible para recolección en la demo' : 'Abriendo el mapa de recolección…'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => navigate('/mapa', { state: { focusPickup: pickup } })}>Ver mapa</Button>
              {stay ? <Button size="sm" variant="secondary" onClick={() => {
                setPickup(''); setPhoto(''); setResult(null);
              }}>Otra foto</Button> : <Button size="sm" variant="secondary" onClick={() => setStay(true)}>Ver análisis</Button>}
            </div>
          </div>
        )}
        {message && <p role="alert" className="rounded-xl bg-tp-sand p-3 text-sm text-tp-ink">{message} No se creó una alerta.</p>}
        {photo && (busy || result) && <AnalysisPhoto url={photo} inspection={result} simulated={example} />}
      </div>
    </section>
  );
}
